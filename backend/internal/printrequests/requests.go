package printrequests

import (
	"context"
	"crypto/rand"
	"database/sql"
	_ "embed"
	"errors"

	"rbs.local/booth/internal/session"
)

//go:embed schema.sql
var schema string

var ErrInvalid = errors.New("invalid print request")

type Queue struct {
	store *session.Store
	db    *sql.DB
}
type Request struct {
	ID        string `json:"id"`
	SessionID string `json:"sessionId,omitempty"`
	Kind      string `json:"kind"`
	Status    string `json:"status"`
	Payment *PaymentReceipt `json:"payment,omitempty"`
	DeliveredAt string `json:"deliveredAt,omitempty"`
}

func New(ctx context.Context, s *session.Store) (*Queue, error) {
	db := s.DB()
	if _, err := db.ExecContext(ctx, schema); err != nil {
		return nil, err
	}
	return &Queue{s, db}, nil
}

// Accepting reports whether new print requests are enabled independently of pickup.
func (q *Queue) Accepting(ctx context.Context) (bool, error) {
	var accepting bool
	err := q.db.QueryRowContext(ctx, `SELECT accepting FROM print_settings WHERE id=1`).Scan(&accepting)
	return accepting, err
}

func (q *Queue) SetAccepting(ctx context.Context, accepting bool) error {
	_, err := q.db.ExecContext(ctx, `UPDATE print_settings SET accepting=? WHERE id=1`, accepting)
	return err
}

func (q *Queue) Add(ctx context.Context, token string, data []byte) (Request, bool, error) {
	asset, err := q.store.Resolve(ctx, token)
	if err != nil {
		return Request{}, false, err
	}
	kind, digest := "original", ""
	if data != nil {
		if err = session.ValidateJPEG(data); err != nil {
			return Request{}, false, err
		}
		kind, digest = "sticker", session.Digest(data)
	}
	tx, err := q.db.BeginTx(ctx, nil)
	if err != nil {
		return Request{}, false, err
	}
	defer tx.Rollback()
	var accepting bool
	if err = tx.QueryRowContext(ctx, `SELECT accepting FROM print_settings WHERE id=1`).Scan(&accepting); err != nil {
		return Request{}, false, err
	}
	if !accepting {
		return Request{}, false, session.ErrConflict
	}
	if err = tx.QueryRowContext(ctx, `SELECT id FROM sessions WHERE id=? AND token=? AND issued_at>?`, asset.SessionID, token, q.store.ValidAfter()).Scan(&asset.SessionID); err != nil {
		return Request{}, false, missing(err)
	}
	res, err := tx.ExecContext(ctx, `INSERT INTO print_requests(id,session_id,kind,digest,jpeg) VALUES (?,?,?,?,?) ON CONFLICT(session_id,kind,digest) DO NOTHING`, rand.Text(), asset.SessionID, kind, digest, data)
	if err != nil {
		return Request{}, false, err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return Request{}, false, err
	}
	var r Request
	err = tx.QueryRowContext(ctx, `SELECT id,kind,status FROM print_requests WHERE session_id=? AND kind=? AND digest=?`, asset.SessionID, kind, digest).Scan(&r.ID, &r.Kind, &r.Status)
	if err != nil {
		return Request{}, false, err
	}
	if err = tx.Commit(); err != nil {
		return Request{}, false, err
	}
	return r, n == 1, nil
}

func (q *Queue) ForGuest(ctx context.Context, token string) ([]Request, error) {
	a, err := q.store.Resolve(ctx, token)
	if err != nil {
		return nil, err
	}
	return q.list(ctx, `WHERE p.session_id=? AND s.token=?`, false, a.SessionID, token)
}
func (q *Queue) ForStaff(ctx context.Context) ([]Request, error) { return q.list(ctx, "", true) }

func (q *Queue) list(ctx context.Context, filter string, staff bool, args ...any) ([]Request, error) {
	rows, err := q.db.QueryContext(ctx, `SELECT p.id,p.session_id,p.kind,p.status,COALESCE(pay.id,''),COALESCE(pay.method,''),COALESCE(pay.amount_vnd,0),COALESCE(d.delivered_at,'') FROM print_requests p JOIN sessions s ON p.session_id=s.id AND s.token IS NOT NULL AND s.issued_at>? LEFT JOIN print_payments pay ON pay.id=p.payment_id LEFT JOIN print_deliveries d ON d.request_id=p.id `+filter+` ORDER BY p.rowid`, append([]any{q.store.ValidAfter()}, args...)...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []Request{}
	for rows.Next() {
		var r Request
		var payment PaymentReceipt
		if err = rows.Scan(&r.ID, &r.SessionID, &r.Kind, &r.Status, &payment.ConfirmationID, &payment.Method, &payment.AmountVnd, &r.DeliveredAt); err != nil {
			return nil, err
		}
		if !staff {
			r.SessionID = ""
			r.DeliveredAt = ""
		} else if payment.ConfirmationID != "" {
			r.Payment = &payment
		}
		list = append(list, r)
	}
	return list, rows.Err()
}

func missing(err error) error {
	if errors.Is(err, sql.ErrNoRows) {
		return session.ErrUnavailable
	}
	return err
}

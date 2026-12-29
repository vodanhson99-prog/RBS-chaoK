package printrequests

import (
	"context"
	"database/sql"
	"errors"
	"slices"
	"strings"

	"rbs.local/booth/internal/session"
)

type PaymentReceipt struct {
	ConfirmationID string `json:"confirmationId"`
	Method string `json:"method"`
	AmountVnd int64 `json:"amountVnd"`
}

type Payment struct {
	ConfirmationID string   `json:"confirmationId"`
	SessionID      string   `json:"sessionId"`
	RequestIDs     []string `json:"requestIds"`
	Method         string   `json:"method"`
	AmountVnd      int64    `json:"amountVnd"`
}
type Approval struct {
	ConfirmationID string   `json:"confirmationId"`
	ApprovedIDs    []string `json:"approvedIds"`
}

func (q *Queue) Confirm(ctx context.Context, p Payment) (Approval, error) {
	if p.ConfirmationID == "" || len(p.ConfirmationID) > 128 || p.SessionID == "" || p.AmountVnd <= 0 || (p.Method != "cash" && p.Method != "transfer") || len(p.RequestIDs) == 0 || len(p.RequestIDs) > 100 {
		return Approval{}, ErrInvalid
	}
	ids := slices.Clone(p.RequestIDs)
	slices.Sort(ids)
	for i, id := range ids {
		if id == "" || strings.Contains(id, ",") || (i > 0 && id == ids[i-1]) {
			return Approval{}, ErrInvalid
		}
	}
	selection := strings.Join(ids, ",")
	// Read before BeginTx: Store and Queue share a single SQLite connection.
	_, originalErr := q.store.Asset(ctx, p.SessionID)
	result := Approval{p.ConfirmationID, ids}
	tx, err := q.db.BeginTx(ctx, nil)
	if err != nil {
		return Approval{}, err
	}
	defer tx.Rollback()
	var sid, old, method string
	var amount int64
	err = tx.QueryRowContext(ctx, "SELECT session_id,selection,method,amount_vnd FROM print_payments WHERE id=?", p.ConfirmationID).Scan(&sid, &old, &method, &amount)
	if err == nil {
		if sid != p.SessionID || old != selection || method != p.Method || amount != p.AmountVnd {
			return Approval{}, session.ErrConflict
		}
		return result, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return Approval{}, err
	}
	if err = tx.QueryRowContext(ctx, "SELECT id FROM sessions WHERE id=? AND token IS NOT NULL AND issued_at>?", p.SessionID, q.store.ValidAfter()).Scan(&sid); err != nil {
		return Approval{}, missing(err)
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO print_payments VALUES (?,?,?,?,?)", p.ConfirmationID, p.SessionID, selection, p.Method, p.AmountVnd); err != nil {
		return Approval{}, err
	}
	for _, id := range ids {
		var kind string
		if e := tx.QueryRowContext(ctx, `SELECT kind FROM print_requests WHERE id=? AND session_id=? AND status='waiting'`, id, p.SessionID).Scan(&kind); e != nil {
			if errors.Is(e, sql.ErrNoRows) {
				return Approval{}, session.ErrConflict
			}
			return Approval{}, e
		}
		if kind == "original" && originalErr != nil {
			return Approval{}, originalErr
		}
		res, err := tx.ExecContext(ctx, "UPDATE print_requests SET status='approved',payment_id=? WHERE id=? AND session_id=? AND status='waiting'", p.ConfirmationID, id, p.SessionID)
		if err != nil {
			return Approval{}, err
		}
		n, err := res.RowsAffected()
		if err != nil {
			return Approval{}, err
		}
		if n != 1 {
			return Approval{}, session.ErrConflict
		}
	}
	if err = tx.Commit(); err != nil {
		return Approval{}, err
	}
	return result, nil
}

func (q *Queue) Discard(ctx context.Context, id string) error {
	r, err := q.db.ExecContext(ctx, `UPDATE print_requests SET status='discarded' WHERE id=? AND status='waiting' AND session_id IN (SELECT id FROM sessions WHERE token IS NOT NULL AND issued_at>?)`, id, q.store.ValidAfter())
	if err != nil {
		return err
	}
	n, err := r.RowsAffected()
	if err != nil {
		return err
	}
	if n != 1 {
		return session.ErrConflict
	}
	return nil
}
// Deliver records physical inspection and handoff, never dispatches a printer.
func (q *Queue) Deliver(ctx context.Context, id string) error {
	res, err := q.db.ExecContext(ctx, `INSERT OR IGNORE INTO print_deliveries(request_id) SELECT p.id FROM print_requests p JOIN sessions s ON s.id=p.session_id WHERE p.id=? AND p.status='approved' AND s.token IS NOT NULL AND s.issued_at>?`, id, q.store.ValidAfter())
	if err != nil { return err }
	n, err := res.RowsAffected()
	if err != nil { return err }
	if n == 0 {
		var exists bool
		if err := q.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM print_deliveries WHERE request_id=?)`, id).Scan(&exists); err != nil { return err }
		if !exists { return session.ErrConflict }
	}
	return nil
}

func (q *Queue) Download(ctx context.Context, id string) ([]byte, error) {
	var approved bool
	if err := q.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM print_requests WHERE id=? AND status='approved')`, id).Scan(&approved); err != nil { return nil, err }
	if !approved { return nil, session.ErrConflict }
	return q.Preview(ctx, id)
}

func (q *Queue) Preview(ctx context.Context, id string) ([]byte, error) {
	var sid, kind string
	var data []byte
	err := q.db.QueryRowContext(ctx, `SELECT p.session_id,p.kind,p.jpeg FROM print_requests p JOIN sessions s ON p.session_id=s.id WHERE p.id=? AND p.status!='discarded' AND s.token IS NOT NULL AND s.issued_at>?`, id, q.store.ValidAfter()).Scan(&sid, &kind, &data)
	if err != nil {
		return nil, missing(err)
	}
	if kind == "sticker" {
		return data, nil
	}
	asset, err := q.store.Asset(ctx, sid)
	return asset.JPEG, err
}

package session

import (
	"context"
	"crypto/rand"
	"database/sql"
	"time"
)

const window = 7 * 24 * time.Hour

func (s *Store) ValidAfter() int64 { return s.Now().Add(-window).UnixNano() }

type Delivery struct {
	Token     string
	ExpiresAt time.Time
}

func (s *Store) Issue(ctx context.Context, id string) (Delivery, error) {
	return s.issue(ctx, id, "")
}
func (s *Store) Reissue(ctx context.Context, id, operation string) (Delivery, error) {
	if operation == "" || len(operation) > 128 {
		return Delivery{}, ErrConflict
	}
	return s.issue(ctx, id, operation)
}

func (s *Store) issue(ctx context.Context, id, operation string) (Delivery, error) {
	s.writes.Lock()
	defer s.writes.Unlock()
	var token, digest sql.NullString
	var issued sql.NullInt64
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Delivery{}, err
	}
	defer tx.Rollback()
	err = tx.QueryRowContext(ctx, "SELECT token,issued_at,digest FROM sessions WHERE id=? AND state='ready'", id).Scan(&token, &issued, &digest)
	if err != nil {
		return Delivery{}, absent(err)
	}
	now := s.Now()
	first := now
	if issued.Valid {
		first = time.Unix(0, issued.Int64).UTC()
		if !now.Before(first.Add(window)) || (!token.Valid && operation == "") {
			return Delivery{}, ErrUnavailable
		}
	}
	if _, err = s.load(id, digest.String); err != nil {
		return Delivery{}, err
	}
	if operation != "" {
		var previous string
		err = tx.QueryRowContext(ctx, "SELECT token_digest FROM reissues WHERE session_id=? AND operation=?", id, operation).Scan(&previous)
		if err == nil {
			if !token.Valid || previous != Digest([]byte(token.String)) {
				return Delivery{}, ErrConflict
			}
			return Delivery{Token: token.String, ExpiresAt: first.Add(window)}, nil
		}
		if err != sql.ErrNoRows {
			return Delivery{}, err
		}
	}
	if operation != "" || !issued.Valid {
		token.String = rand.Text()
		if _, err = tx.ExecContext(ctx, "UPDATE sessions SET token=?,issued_at=? WHERE id=?", token.String, first.UnixNano(), id); err != nil {
			return Delivery{}, err
		}
		if operation != "" {
			if _, err = tx.ExecContext(ctx, "INSERT INTO reissues VALUES (?,?,?)", id, operation, Digest([]byte(token.String))); err != nil {
				return Delivery{}, err
			}
		}
	}
	if err = tx.Commit(); err != nil {
		return Delivery{}, err
	}
	return Delivery{Token: token.String, ExpiresAt: first.Add(window)}, nil
}

func (s *Store) Revoke(ctx context.Context, id string) error {
	s.writes.Lock()
	defer s.writes.Unlock()
	r, err := s.db.ExecContext(ctx, "UPDATE sessions SET token=NULL WHERE id=? AND issued_at IS NOT NULL", id)
	if err != nil {
		return err
	}
	n, err := r.RowsAffected()
	if err != nil {
		return err
	}
	if n != 1 {
		return ErrUnavailable
	}
	return nil
}

type Summary struct {
	ID        string    `json:"id"`
	Status    string    `json:"status"`
	ExpiresAt time.Time `json:"expiresAt"`
}

func (s *Store) Sessions(ctx context.Context) ([]Summary, error) {
	rows, err := s.db.QueryContext(ctx, "SELECT id, COALESCE(token,''),issued_at FROM sessions WHERE state='ready' AND (issued_at IS NULL OR issued_at>?) ORDER BY issued_at DESC, rowid DESC", s.ValidAfter())
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	summaries := []Summary{}
	for rows.Next() {
		var v Summary
		var token string
		var issued sql.NullInt64
		if err = rows.Scan(&v.ID, &token, &issued); err != nil {
			return nil, err
		}
		v.Status = "unissued"
		if issued.Valid {
			v.ExpiresAt = time.Unix(0, issued.Int64).UTC().Add(window)
			v.Status = "active"
			if token == "" {
				v.Status = "revoked"
			}
		}
		summaries = append(summaries, v)
	}
	return summaries, rows.Err()
}

func (s *Store) PickupExpiry(ctx context.Context, token string) (time.Time, error) {
	var issued int64
	err := s.db.QueryRowContext(ctx, "SELECT issued_at FROM sessions WHERE token=? AND state='ready' AND issued_at>?", token, s.ValidAfter()).Scan(&issued)
	if err != nil {
		return time.Time{}, absent(err)
	}
	return time.Unix(0, issued).UTC().Add(window), nil
}

func (s *Store) Resolve(ctx context.Context, token string) (Asset, error) {
	var id, digest string
	if err := s.db.QueryRowContext(ctx, "SELECT id,digest FROM sessions WHERE token=? AND state='ready' AND issued_at>?", token, s.ValidAfter()).Scan(&id, &digest); err != nil {
		return Asset{}, absent(err)
	}
	return s.load(id, digest)
}

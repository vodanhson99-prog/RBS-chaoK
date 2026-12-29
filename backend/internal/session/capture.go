package session

import (
	"context"
	"crypto/rand"
	"database/sql"
)

func (s *Store) ResumeCapture(ctx context.Context, id string) (Draft, []int, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, id, false)
	if err != nil {
		return d, nil, err
	}
	if d.Claimed != "" || d.RecoveryPending() {
		return d, nil, ErrConflict
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return d, nil, err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "INSERT INTO draft_capture(draft_id,total) VALUES (?,?) ON CONFLICT(draft_id) DO UPDATE SET epoch=epoch+1", id, d.Total); err != nil {
		return d, nil, err
	}
	rows, err := tx.QueryContext(ctx, "SELECT idx FROM draft_sources WHERE draft_id=? ORDER BY idx", id)
	if err != nil {
		return d, nil, err
	}
	defer rows.Close()
	indices := make([]int, 0, d.Total)
	for rows.Next() {
		var index int
		if err = rows.Scan(&index); err != nil {
			return d, nil, err
		}
		indices = append(indices, index)
	}
	if err = rows.Err(); err != nil {
		return d, nil, err
	}
	if err = tx.Commit(); err != nil {
		return d, nil, err
	}
	d.Epoch++
	return d, indices, nil
}

func (s *Store) ReplaceCaptureSource(ctx context.Context, id string, index, epoch int, operation string, data []byte) error {
	if operation == "" || len(operation) > 100 {
		return ErrConflict
	}
	if err := ValidateJPEG(data); err != nil {
		return err
	}
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, id, false)
	if err != nil {
		return err
	}
	if d.Epoch == 0 || d.Epoch != epoch || index < 0 || index >= d.Total {
		return ErrConflict
	}
	digest := Digest(data)
	var previousDigest string
	var previousIndex int
	err = s.db.QueryRowContext(ctx, "SELECT idx,digest FROM draft_replacements WHERE draft_id=? AND operation=?", id, operation).Scan(&previousIndex, &previousDigest)
	if err == nil {
		if index == previousIndex && digest == previousDigest {
			return nil
		}
		return ErrConflict
	}
	if err != sql.ErrNoRows {
		return err
	}
	if d.Claimed != "" || d.RecoveryPending() {
		return ErrConflict
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	r, err := tx.ExecContext(ctx, "INSERT INTO draft_replacements(draft_id,operation,idx,prior,digest) SELECT draft_id,?,idx,jpeg,? FROM draft_sources WHERE draft_id=? AND idx=?", operation, digest, id, index)
	if err != nil {
		return err
	}
	n, err := r.RowsAffected()
	if err != nil {
		return err
	}
	if n != 1 {
		return ErrConflict
	}
	if _, err = tx.ExecContext(ctx, "UPDATE draft_sources SET jpeg=? WHERE draft_id=? AND idx=?", data, id, index); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "UPDATE drafts SET invite=? WHERE id=?", rand.Text(), id); err != nil {
		return err
	}
	return tx.Commit()
}

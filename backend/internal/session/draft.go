package session

import (
	"bytes"
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"time"
)

var ErrForbidden = errors.New("forbidden")

const recoveryDevice = "recovered"

func (d Draft) RecoveryPending() bool { return d.Device == recoveryDevice }

type Draft struct {
	ID, Invite, Claimed, Device, FrameID string
	Slots, Total                         int
	Epoch                                int
	Cancelled                            bool
	Uploaded                             int
	HasFinal                             bool
}

func (s *Store) NewDraft(ctx context.Context, slots int) (string, error) {
	return s.NewFramedDraft(ctx, slots, "")
}

func (s *Store) ShortCapture(ctx context.Context) (bool, error) {
	var short bool
	err := s.db.QueryRowContext(ctx, "SELECT coalesce((SELECT short FROM capture_settings WHERE singleton=1),0)").Scan(&short)
	return short, err
}

func (s *Store) SetShortCapture(ctx context.Context, short bool) error {
	_, err := s.db.ExecContext(ctx, "INSERT INTO capture_settings(singleton,short) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET short=excluded.short", short)
	return err
}

func (s *Store) NewFramedDraft(ctx context.Context, slots int, frameID string) (string, error) {
	return s.newFramedDraft(ctx, slots, frameID, false)
}

func (s *Store) NewCaptureDraft(ctx context.Context, slots int, frameID string) (string, error) {
	return s.newFramedDraft(ctx, slots, frameID, true)
}

func (s *Store) newFramedDraft(ctx context.Context, slots int, frameID string, managed bool) (string, error) {
	if slots != 2 && slots != 3 && slots != 4 && slots != 6 {
		return "", ErrConflict
	}
	if frameID != "" {
		counts := map[string]int{
			"rbs-k42-six":        6,
			"my-team-six-strip":  4,
			"robotics-four-blue": 4,
			"robotics-two-gray":  2,
			"robotics-four-navy": 4,
			"navy-four-strip":    4,
		}
		if counts[frameID] != slots {
			return "", ErrConflict
		}
	}
	s.drafts.Lock()
	defer s.drafts.Unlock()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	id, invite := rand.Text(), rand.Text()
	if _, err = tx.ExecContext(ctx, "INSERT INTO sessions(id) VALUES (?)", id); err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO drafts(id,slots,invite,created_at) VALUES (?,?,?,?)", id, slots, invite, s.Now().UnixNano()); err != nil {
		return "", err
	}
	if frameID != "" {
		if _, err = tx.ExecContext(ctx, "INSERT INTO draft_frames(draft_id,frame_id) VALUES (?,?)", id, frameID); err != nil {
			return "", err
		}
	}
	if managed {
		if _, err = tx.ExecContext(ctx, "INSERT INTO draft_capture(draft_id,total) VALUES (?,? + CASE WHEN (SELECT short FROM capture_settings WHERE singleton=1)=1 THEN 0 ELSE 2 END)", id, slots); err != nil {
			return "", err
		}
	}
	return id, tx.Commit()
}

func (s *Store) draft(ctx context.Context, key string, guest bool) (Draft, error) {
	var d Draft
	var claimed, device sql.NullString
	var cancelled int
	column := "id"
	if guest {
		column = "invite"
	}
	err := s.db.QueryRowContext(ctx, "SELECT drafts.id,drafts.invite,drafts.slots,drafts.claimed,drafts.device,drafts.cancelled,coalesce(draft_frames.frame_id,''),coalesce(draft_capture.total,drafts.slots+2),coalesce(draft_capture.epoch,0) FROM drafts LEFT JOIN draft_frames ON draft_frames.draft_id=drafts.id LEFT JOIN draft_capture ON draft_capture.draft_id=drafts.id WHERE drafts."+column+"=? AND drafts.created_at>? AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id=drafts.id AND (issued_at IS NULL OR token IS NOT NULL))", key, s.ValidAfter()).Scan(&d.ID, &d.Invite, &d.Slots, &claimed, &device, &cancelled, &d.FrameID, &d.Total, &d.Epoch)
	if err != nil {
		return d, absent(err)
	}
	d.Claimed = claimed.String
	d.Device = device.String
	d.Cancelled = cancelled != 0
	if d.Cancelled {
		return Draft{}, ErrUnavailable
	}
	return d, nil
}
func (s *Store) Draft(ctx context.Context, key string, guest bool, device string) (Draft, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return d, err
	}
	if guest && d.Claimed != "" && (d.Claimed != "phone" || d.Device != Digest([]byte(device))) {
		if d.Claimed == "phone" {
			return Draft{ID: d.ID, Claimed: d.Claimed}, ErrForbidden
		}
		return Draft{}, ErrForbidden
	}
	err = s.db.QueryRowContext(ctx, "SELECT (SELECT count(*) FROM draft_sources ds WHERE ds.draft_id=? AND ds.idx=(SELECT count(*) FROM draft_sources prev WHERE prev.draft_id=ds.draft_id AND prev.idx<ds.idx)), state='ready' FROM sessions WHERE id=?", d.ID, d.ID).Scan(&d.Uploaded, &d.HasFinal)
	return d, err
}
func (s *Store) DraftSource(ctx context.Context, key string, index int, data []byte, guest bool, device string) ([]byte, error) {
	return s.draftSource(ctx, key, index, data, guest, device, 0)
}

func (s *Store) WriteCaptureSource(ctx context.Context, key string, index int, data []byte, epoch int) error {
	_, err := s.draftSource(ctx, key, index, data, false, "", epoch)
	return err
}

func (s *Store) draftSource(ctx context.Context, key string, index int, data []byte, guest bool, device string, epoch int) ([]byte, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return nil, err
	}
	if !guest && d.Device == recoveryDevice {
		return nil, ErrConflict
	}
	if index < 0 || index >= d.Total {
		return nil, ErrUnavailable
	}
	if guest || data == nil {
		// The invite holder must decode every original before acknowledging handoff.
		if guest && d.Claimed != "" && (d.Claimed != "phone" || d.Device != Digest([]byte(device))) {
			return nil, ErrForbidden
		}
		var b []byte
		err = s.db.QueryRowContext(ctx, "SELECT jpeg FROM draft_sources WHERE draft_id=? AND idx=?", d.ID, index).Scan(&b)
		return b, absent(err)
	}
	if d.Epoch != epoch {
		return nil, ErrConflict
	}
	if err = ValidateJPEG(data); err != nil {
		return nil, err
	}
	var prev []byte
	err = s.db.QueryRowContext(ctx, "SELECT jpeg FROM draft_sources WHERE draft_id=? AND idx=?", d.ID, index).Scan(&prev)
	if err == nil {
		if !bytes.Equal(prev, data) {
			return nil, ErrConflict
		}
		return nil, nil
	}
	if err != sql.ErrNoRows {
		return nil, err
	}
	if d.Claimed != "" {
		return nil, ErrConflict
	}
	_, err = s.db.ExecContext(ctx, "INSERT INTO draft_sources(draft_id,idx,jpeg) VALUES(?,?,?)", d.ID, index, data)
	return nil, err
}
func (s *Store) DraftInvite(ctx context.Context, id string) (Draft, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, id, false)
	if err != nil {
		return d, err
	}
	if d.Device == recoveryDevice || d.Claimed == "phone" {
		return d, ErrConflict
	}
	var count int
	err = s.db.QueryRowContext(ctx, "SELECT count(*) FROM draft_sources WHERE draft_id=?", id).Scan(&count)
	if err != nil {
		return d, err
	}
	if count != d.Total {
		return d, ErrConflict
	}
	return d, nil
}
func (s *Store) ClaimDraft(ctx context.Context, key string, guest bool, device string) error {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return err
	}
	if !guest && d.Device == recoveryDevice {
		return ErrConflict
	}
	owner := "pc"
	hash := ""
	if guest {
		owner = "phone"
		hash = Digest([]byte(device))
	}
	if d.Claimed != "" {
		if d.Claimed == owner && d.Device == hash {
			return nil
		}
		return ErrConflict
	}
	var count int
	if err = s.db.QueryRowContext(ctx, "SELECT count(*) FROM draft_sources WHERE draft_id=?", d.ID).Scan(&count); err != nil {
		return err
	}
	if count != d.Total {
		return ErrConflict
	}
	result, err := s.db.ExecContext(ctx, "UPDATE drafts SET claimed=?,device=? WHERE id=? AND invite=? AND claimed IS NULL AND cancelled=0 AND created_at>? AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id=drafts.id AND (issued_at IS NULL OR token IS NOT NULL))", owner, hash, d.ID, d.Invite, s.ValidAfter())
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 1 {
		return nil
	}
	current, err := s.draft(ctx, key, guest)
	if err != nil {
		return err
	}
	if current.Claimed == owner && current.Device == hash {
		return nil
	}
	return ErrConflict
}
func (s *Store) CancelDraft(ctx context.Context, id string) error {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	var owner, device sql.NullString
	var cancelled int
	err := s.db.QueryRowContext(ctx, "SELECT claimed,device,cancelled FROM drafts WHERE id=? AND created_at>?", id, s.ValidAfter()).Scan(&owner, &device, &cancelled)
	if err != nil {
		return absent(err)
	}
	if owner.Valid || device.String == recoveryDevice {
		return ErrConflict
	}
	if cancelled != 0 {
		return nil
	}
	result, err := s.db.ExecContext(ctx, "UPDATE drafts SET cancelled=1 WHERE id=? AND claimed IS NULL", id)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrConflict
	}
	return nil
}
func (s *Store) FinalDraft(ctx context.Context, key string, guest bool, device string, data []byte) (Delivery, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return Delivery{}, err
	}
	if guest {
		if d.Claimed != "phone" || d.Device != Digest([]byte(device)) {
			return Delivery{}, ErrForbidden
		}
	} else if d.Claimed != "pc" {
		return Delivery{}, ErrConflict
	}
	if _, err = s.Save(ctx, d.ID, data); err != nil {
		return Delivery{}, err
	}
	return s.Issue(ctx, d.ID)
}
func (s *Store) DraftDelivery(ctx context.Context, key string, guest bool, device string) (Delivery, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return Delivery{}, err
	}
	if guest {
		if d.Claimed != "phone" || d.Device != Digest([]byte(device)) {
			return Delivery{}, ErrForbidden
		}
	} else if d.Claimed != "pc" {
		return Delivery{}, ErrConflict
	}
	var token string
	var issued int64
	if err = s.db.QueryRowContext(ctx, "SELECT token,issued_at FROM sessions WHERE id=? AND token IS NOT NULL AND issued_at>?", d.ID, s.ValidAfter()).Scan(&token, &issued); err != nil {
		return Delivery{}, absent(err)
	}
	return Delivery{Token: token, ExpiresAt: time.Unix(0, issued).UTC().Add(window)}, nil
}

// CloseDraft abandons an unfinished booth draft without deleting its files.
func (s *Store) CloseDraft(ctx context.Context, id string) error {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	var owner, device sql.NullString
	var cancelled int
	var state string
	var issued sql.NullInt64
	err := s.db.QueryRowContext(ctx, "SELECT d.claimed,d.device,d.cancelled,s.state,s.issued_at FROM drafts d JOIN sessions s ON s.id=d.id WHERE d.id=? AND d.created_at>?", id, s.ValidAfter()).Scan(&owner, &device, &cancelled, &state, &issued)
	if err != nil {
		return absent(err)
	}
	if owner.String == "phone" || device.String == recoveryDevice || state == "ready" || issued.Valid {
		return ErrConflict
	}
	if cancelled != 0 {
		return nil
	}
	result, err := s.db.ExecContext(ctx, "UPDATE drafts SET cancelled=1 WHERE id=? AND created_at>? AND (claimed IS NULL OR claimed!='phone') AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id=drafts.id AND state!='ready' AND issued_at IS NULL)", id, s.ValidAfter())
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrConflict
	}
	return nil
}

// ResumeDraft publishes only an already verified final belonging to the current editor.
func (s *Store) ResumeDraft(ctx context.Context, key string, guest bool, device string) (Delivery, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	d, err := s.draft(ctx, key, guest)
	if err != nil {
		return Delivery{}, err
	}
	if guest {
		if d.Claimed != "phone" || d.Device != Digest([]byte(device)) {
			return Delivery{}, ErrForbidden
		}
	} else if d.Claimed != "pc" {
		return Delivery{}, ErrConflict
	}
	return s.Issue(ctx, d.ID)
}

func DraftReference(id string) string { return Digest([]byte(id))[:8] }

// RecoverDraft rotates the invite, revoking both the old link and device ownership.
func (s *Store) RecoverDraft(ctx context.Context, reference string) (Draft, error) {
	s.drafts.Lock()
	defer s.drafts.Unlock()
	if len(reference) != 8 {
		return Draft{}, ErrUnavailable
	}
	rows, err := s.db.QueryContext(ctx, "SELECT d.id,d.invite,d.slots,coalesce(f.frame_id,''),s.digest IS NULL AND s.issued_at IS NULL AND (coalesce(d.claimed,'')='phone' OR (d.claimed IS NULL AND coalesce(d.device,'')='recovered')) FROM drafts d JOIN sessions s ON s.id=d.id LEFT JOIN draft_frames f ON f.draft_id=d.id WHERE d.cancelled=0 AND d.created_at>?", s.ValidAfter())
	if err != nil {
		return Draft{}, err
	}
	var found Draft
	var eligible bool
	matches := 0
	for rows.Next() {
		var d Draft
		var allowed bool
		if err = rows.Scan(&d.ID, &d.Invite, &d.Slots, &d.FrameID, &allowed); err != nil {
			break
		}
		if DraftReference(d.ID) == reference {
			found = d
			eligible = allowed
			matches++
		}
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if err != nil {
		return Draft{}, err
	}
	if matches != 1 || !eligible {
		return Draft{}, ErrUnavailable
	}
	oldInvite := found.Invite
	found.Invite = rand.Text()
	result, err := s.db.ExecContext(ctx, "UPDATE drafts SET invite=?,claimed=NULL,device='recovered' WHERE id=? AND invite=? AND cancelled=0 AND created_at>? AND (claimed='phone' OR (claimed IS NULL AND device='recovered')) AND EXISTS (SELECT 1 FROM sessions WHERE sessions.id=drafts.id AND digest IS NULL AND issued_at IS NULL)", found.Invite, found.ID, oldInvite, s.ValidAfter())
	if err != nil {
		return Draft{}, err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return Draft{}, err
	}
	if n != 1 {
		return Draft{}, ErrUnavailable
	}
	return found, nil
}

func (s *Store) IsDraft(ctx context.Context, id string) (bool, error) {
	var n int
	err := s.db.QueryRowContext(ctx, "SELECT count(*) FROM drafts WHERE id=?", id).Scan(&n)
	return n != 0, err
}

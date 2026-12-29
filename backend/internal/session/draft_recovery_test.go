package session

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/jpeg"
	"testing"
	"time"
)

func TestFramedDraftValidationAndLegacyDatabase(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	s, err := Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	id, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.DB().ExecContext(ctx, "DROP TABLE draft_frames"); err != nil {
		t.Fatal(err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if d, err := s.Draft(ctx, id, false, ""); err != nil || d.FrameID != "" {
		t.Fatalf("legacy draft: %q %v", d.FrameID, err)
	}
	for frame, slots := range map[string]int{
		"rbs-k42-six":        6,
		"my-team-six-strip":  4,
		"robotics-four-blue": 4,
		"robotics-two-gray":  2,
		"robotics-four-navy": 4,
		"navy-four-strip":    4,
	} {
		id, err := s.NewFramedDraft(ctx, slots, frame)
		if err != nil {
			t.Fatalf("create %s: %v", frame, err)
		}
		if d, err := s.Draft(ctx, id, false, ""); err != nil || d.FrameID != frame {
			t.Fatalf("frame %s: %q %v", frame, d.FrameID, err)
		}
		if _, err := s.NewFramedDraft(ctx, 3, frame); !errors.Is(err, ErrConflict) {
			t.Fatalf("mismatched %s: %v", frame, err)
		}
	}
}

func TestDraftRecoveryCloseAndResume(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	s, err := Open(ctx, t.TempDir(), func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	var photo bytes.Buffer
	if err := jpeg.Encode(&photo, image.NewGray(image.Rect(0, 0, 2, 2)), nil); err != nil {
		t.Fatal(err)
	}
	newDraft := func() (string, Draft) {
		t.Helper()
		id, err := s.NewFramedDraft(ctx, 2, "robotics-two-gray")
		if err != nil {
			t.Fatal(err)
		}
		for i := range 4 {
			if _, err := s.DraftSource(ctx, id, i, photo.Bytes(), false, ""); err != nil {
				t.Fatal(err)
			}
		}
		d, err := s.DraftInvite(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		return id, d
	}
	partial, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.DraftSource(ctx, partial, 0, nil, false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("missing valid source: %v", err)
	}
	if _, err := s.DraftSource(ctx, partial, 1, photo.Bytes(), false, ""); err != nil {
		t.Fatal(err)
	}
	if info, err := s.Draft(ctx, partial, false, ""); err != nil || info.Uploaded != 0 {
		t.Fatalf("noncontiguous uploaded: %d %v", info.Uploaded, err)
	}
	id, d := newDraft()
	if _, err := s.RecoverDraft(ctx, DraftReference(id)); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("unclaimed recovery: %v", err)
	}
	if got, err := s.DraftSource(ctx, id, 0, nil, false, ""); err != nil || !bytes.Equal(got, photo.Bytes()) {
		t.Fatalf("operator source: %v", err)
	}
	if _, err := s.DraftSource(ctx, id, 4, nil, false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("missing source: %v", err)
	}
	if err := s.ClaimDraft(ctx, d.Invite, true, "old"); err != nil {
		t.Fatal(err)
	}
	if err := s.CloseDraft(ctx, id); !errors.Is(err, ErrConflict) {
		t.Fatalf("close phone: %v", err)
	}
	newInvite, err := s.RecoverDraft(ctx, DraftReference(id))
	if err != nil {
		t.Fatal(err)
	}
	if newInvite.FrameID != "robotics-two-gray" {
		t.Fatalf("recovery frame: %q", newInvite.FrameID)
	}
	if _, err := s.Draft(ctx, d.Invite, true, "old"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("old invite: %v", err)
	}
	status, err := s.Draft(ctx, id, false, "")
	if err != nil || !status.RecoveryPending() {
		t.Fatalf("booth did not distinguish phone recovery: %v", err)
	}
	if _, err := s.DraftInvite(ctx, id); !errors.Is(err, ErrConflict) {
		t.Fatalf("booth could republish staff recovery QR: %v", err)
	}
	if err := s.ClaimDraft(ctx, id, false, ""); !errors.Is(err, ErrConflict) {
		t.Fatalf("booth could claim recovery: %v", err)
	}
	if err := s.CloseDraft(ctx, id); !errors.Is(err, ErrConflict) {
		t.Fatalf("booth could close recovery: %v", err)
	}
	retry, err := s.RecoverDraft(ctx, DraftReference(id))
	if err != nil {
		t.Fatalf("recovery retry: %v", err)
	}
	if _, err := s.Draft(ctx, newInvite.Invite, true, "new"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("retry did not revoke invite: %v", err)
	}
	newInvite = retry
	if info, err := s.Draft(ctx, newInvite.Invite, true, "new"); err != nil || info.FrameID != "robotics-two-gray" {
		t.Fatalf("recovered guest frame: %q %v", info.FrameID, err)
	}
	if err := s.ClaimDraft(ctx, newInvite.Invite, true, "new"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ResumeDraft(ctx, newInvite.Invite, true, "old"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("old device: %v", err)
	}
	if _, err := s.ResumeDraft(ctx, newInvite.Invite, true, "new"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("missing final: %v", err)
	}
	if _, err := s.Save(ctx, id, photo.Bytes()); err != nil {
		t.Fatal(err)
	}
	if _, err := s.RecoverDraft(ctx, DraftReference(id)); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("recover final: %v", err)
	}
	first, err := s.ResumeDraft(ctx, newInvite.Invite, true, "new")
	if err != nil {
		t.Fatal(err)
	}
	second, err := s.ResumeDraft(ctx, newInvite.Invite, true, "new")
	if err != nil || first.Token != second.Token {
		t.Fatalf("resume retry: %v", err)
	}

	closed, _ := newDraft()
	if err := s.ClaimDraft(ctx, closed, false, ""); err != nil {
		t.Fatal(err)
	}
	if err := s.CloseDraft(ctx, closed); err != nil {
		t.Fatal(err)
	}
	if err := s.CloseDraft(ctx, closed); err != nil {
		t.Fatalf("close retry: %v", err)
	}
	if _, err := s.Draft(ctx, closed, false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("closed visible: %v", err)
	}
	var n int
	if err := s.DB().QueryRowContext(ctx, "SELECT count(*) FROM draft_sources WHERE draft_id=?", closed).Scan(&n); err != nil || n != 4 {
		t.Fatalf("originals lost: %d %v", n, err)
	}
	if _, err := s.ResumeDraft(ctx, closed, false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("closed resume: %v", err)
	}

	expired, old := newDraft()
	if err := s.ClaimDraft(ctx, old.Invite, true, "device"); err != nil {
		t.Fatal(err)
	}
	now = now.Add(7 * 24 * time.Hour)
	if _, err := s.RecoverDraft(ctx, DraftReference(expired)); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("expired recovery: %v", err)
	}
}

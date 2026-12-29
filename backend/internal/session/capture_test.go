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

func TestCaptureRecoveryAndReplacement(t *testing.T) {
	ctx := context.Background()
	s, err := Open(ctx, t.TempDir(), time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	photo := func(value byte) []byte {
		img := image.NewGray(image.Rect(0, 0, 2, 2))
		for i := range img.Pix {
			img.Pix[i] = value
		}
		var b bytes.Buffer
		check(jpeg.Encode(&b, img, nil))
		return b.Bytes()
	}
	old, replacement := photo(0), photo(255)
	id, err := s.NewCaptureDraft(ctx, 2, "")
	check(err)
	for _, i := range []int{0, 2, 3} {
		check(s.WriteCaptureSource(ctx, id, i, old, 1))
	}
	d, indices, err := s.ResumeCapture(ctx, id)
	check(err)
	if len(indices) != 3 || indices[0] != 0 || indices[1] != 2 || indices[2] != 3 {
		t.Fatalf("saved indices: %v", indices)
	}
	if err := s.WriteCaptureSource(ctx, id, 1, old, 1); !errors.Is(err, ErrConflict) {
		t.Fatalf("old page: %v", err)
	}
	if _, err := s.DraftInvite(ctx, id); !errors.Is(err, ErrConflict) {
		t.Fatalf("incomplete invite: %v", err)
	}
	check(s.WriteCaptureSource(ctx, id, 1, old, d.Epoch))
	before, err := s.DraftInvite(ctx, id)
	check(err)
	check(s.ReplaceCaptureSource(ctx, id, 0, d.Epoch, "replace-one", replacement))
	first, err := s.DraftInvite(ctx, id)
	check(err)
	check(s.ReplaceCaptureSource(ctx, id, 0, d.Epoch, "replace-one", replacement))
	after, err := s.DraftInvite(ctx, id)
	check(err)
	if first.Invite != after.Invite || first.Invite == before.Invite {
		t.Fatal("invite did not rotate exactly once")
	}
	if err := s.ClaimDraft(ctx, before.Invite, true, "phone"); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("old invite claim: %v", err)
	}
	check(s.ClaimDraft(ctx, after.Invite, true, "phone"))
	if err := s.ReplaceCaptureSource(ctx, id, 0, d.Epoch, "replace-two", old); !errors.Is(err, ErrConflict) {
		t.Fatalf("replacement after claim: %v", err)
	}
	got, err := s.DraftSource(ctx, after.Invite, 0, nil, true, "phone")
	check(err)
	if !bytes.Equal(got, replacement) {
		t.Fatal("phone did not get replacement")
	}
	var prior []byte
	check(s.db.QueryRowContext(ctx, "SELECT prior FROM draft_replacements WHERE draft_id=? AND operation=?", id, "replace-one").Scan(&prior))
	if !bytes.Equal(prior, old) {
		t.Fatal("original was not retained")
	}
}

func TestCaptureCountPinned(t *testing.T) {
	ctx := context.Background()
	s, err := Open(ctx, t.TempDir(), time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if err := s.SetShortCapture(ctx, true); err != nil {
		t.Fatal(err)
	}
	id, err := s.NewCaptureDraft(ctx, 2, "")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.SetShortCapture(ctx, false); err != nil {
		t.Fatal(err)
	}
	var b bytes.Buffer
	if err := jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, 2, 2)), nil); err != nil {
		t.Fatal(err)
	}
	for i := range 2 {
		if err := s.WriteCaptureSource(ctx, id, i, b.Bytes(), 1); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.DraftSource(ctx, id, 2, b.Bytes(), false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("extra shot: %v", err)
	}
	if _, err := s.DraftInvite(ctx, id); err != nil {
		t.Fatal(err)
	}
	if err := s.ClaimDraft(ctx, id, false, ""); err != nil {
		t.Fatal(err)
	}
	legacy, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	d, err := s.Draft(ctx, legacy, false, "")
	if err != nil || d.Total != 4 {
		t.Fatalf("legacy draft: %+v %v", d, err)
	}
}

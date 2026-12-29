package session

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/jpeg"
	"sync"
	"testing"
	"time"
)

func TestDraftCountsRaceRetryExpiry(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	s, err := Open(ctx, t.TempDir(), func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	var photo bytes.Buffer
	if err = jpeg.Encode(&photo, image.NewGray(image.Rect(0, 0, 2, 2)), nil); err != nil {
		t.Fatal(err)
	}
	for _, count := range []int{2, 3, 4, 6} {
		id, err := s.NewDraft(ctx, count)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = s.DraftInvite(ctx, id); !errors.Is(err, ErrConflict) {
			t.Fatalf("incomplete invite: %v", err)
		}
		for i := range count + 2 {
			if i == count {
				if err = s.ClaimDraft(ctx, id, false, ""); !errors.Is(err, ErrConflict) {
					t.Fatalf("claimed without spares: %v", err)
				}
			}
			if _, err = s.DraftSource(ctx, id, i, photo.Bytes(), false, ""); err != nil {
				t.Fatal(err)
			}
		}
		d, err := s.DraftInvite(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		if b, err := s.DraftSource(ctx, d.Invite, count+1, nil, true, "device"); err != nil || !bytes.Equal(b, photo.Bytes()) {
			t.Fatalf("last spare unavailable before claim: %v", err)
		}
		if _, err = s.DraftSource(ctx, id, count+2, photo.Bytes(), false, ""); !errors.Is(err, ErrUnavailable) {
			t.Fatalf("accepted excess source: %v", err)
		}
		var wg sync.WaitGroup
		results := make(chan error, 2)
		wg.Add(2)
		go func() { defer wg.Done(); results <- s.ClaimDraft(ctx, id, false, "") }()
		go func() { defer wg.Done(); results <- s.ClaimDraft(ctx, d.Invite, true, "device") }()
		wg.Wait()
		close(results)
		ok, conflict := 0, 0
		for e := range results {
			if e == nil {
				ok++
			} else if errors.Is(e, ErrConflict) {
				conflict++
			} else {
				t.Fatal(e)
			}
		}
		if ok != 1 || conflict != 1 {
			t.Fatalf("race: %d %d", ok, conflict)
		}
		current, err := s.Draft(ctx, id, false, "")
		if err != nil {
			t.Fatal(err)
		}
		guest := current.Claimed == "phone"
		key := id
		device := ""
		if guest {
			key = d.Invite
			device = "device"
			if _, err = s.Draft(ctx, key, true, "other"); !errors.Is(err, ErrForbidden) {
				t.Fatalf("other device: %v", err)
			}
		}
		if err = s.ClaimDraft(ctx, key, guest, device); err != nil {
			t.Fatal(err)
		}
		if _, err = s.DraftSource(ctx, id, 0, photo.Bytes(), false, ""); err != nil {
			t.Fatal(err)
		}
		first, err := s.FinalDraft(ctx, key, guest, device, photo.Bytes())
		if err != nil {
			t.Fatal(err)
		}
		again, err := s.FinalDraft(ctx, key, guest, device, photo.Bytes())
		if err != nil || again.Token != first.Token {
			t.Fatalf("retry: %v", err)
		}
		if err = s.Revoke(ctx, id); err != nil {
			t.Fatal(err)
		}
		if _, err = s.FinalDraft(ctx, key, guest, device, photo.Bytes()); !errors.Is(err, ErrUnavailable) {
			t.Fatalf("revoked retry: %v", err)
		}
	}
	for _, n := range []int{0, 1, 5, 7} {
		if _, err = s.NewDraft(ctx, n); !errors.Is(err, ErrConflict) {
			t.Fatalf("count %d: %v", n, err)
		}
	}
	id, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(7 * 24 * time.Hour)
	if _, err = s.Draft(ctx, id, false, ""); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("expiry: %v", err)
	}
}

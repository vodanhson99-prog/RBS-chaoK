package printrequests

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"rbs.local/booth/internal/session"
)

func jpg(t *testing.T, n uint8) []byte {
	t.Helper()
	img := image.NewGray(image.Rect(0, 0, 8, 8))
	img.SetGray(0, 0, color.Gray{Y: n})
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}
func setup(t *testing.T) (context.Context, *session.Store, *Queue, *time.Time) {
	t.Helper()
	ctx := context.Background()
	now := time.Now()
	s, e := session.Open(ctx, t.TempDir(), func() time.Time { return now })
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { s.Close() })
	q, e := New(ctx, s)
	if e != nil {
		t.Fatal(e)
	}
	if e = q.SetAccepting(ctx, true); e != nil {
		t.Fatal(e)
	}
	return ctx, s, q, &now
}
func issue(t *testing.T, ctx context.Context, s *session.Store) (string, session.Delivery) {
	t.Helper()
	id, e := s.New(ctx)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = s.Save(ctx, id, jpg(t, 11)); e != nil {
		t.Fatal(e)
	}
	l, e := s.Issue(ctx, id)
	if e != nil {
		t.Fatal(e)
	}
	return id, l
}
func add(t *testing.T, ctx context.Context, q *Queue, link session.Delivery, b []byte) Request {
	t.Helper()
	r, fresh, e := q.Add(ctx, link.Token, b)
	if e != nil || !fresh {
		t.Fatalf("add: %v %v", r, e)
	}
	return r
}
func TestPrintGateReceiptsAndDelivery(t *testing.T) {
	ctx, s, q, _ := setup(t)
	id, link := issue(t, ctx, s)
	r := add(t, ctx, q, link, nil)
	if err := q.SetAccepting(ctx, false); err != nil {
		t.Fatal(err)
	}
	reopened, err := New(ctx, s)
	if err != nil {
		t.Fatal(err)
	}
	if accepting, err := reopened.Accepting(ctx); err != nil || accepting {
		t.Fatalf("pause not persisted: %v %v", accepting, err)
	}
	if _, _, err := reopened.Add(ctx, link.Token, jpg(t, 42)); !errors.Is(err, session.ErrConflict) {
		t.Fatalf("paused add: %v", err)
	}
	if err := q.Deliver(ctx, r.ID); !errors.Is(err, session.ErrConflict) {
		t.Fatalf("delivered unpaid: %v", err)
	}
	p := Payment{"batch-1", id, []string{r.ID}, "transfer", 30000}
	if _, err := q.Confirm(ctx, p); err != nil {
		t.Fatal(err)
	}
	if err := q.Deliver(ctx, r.ID); err != nil {
		t.Fatal(err)
	}
	if err := q.Deliver(ctx, r.ID); err != nil {
		t.Fatal(err)
	}
	staff, err := reopened.ForStaff(ctx)
	if err != nil || len(staff) != 1 || staff[0].Payment == nil || staff[0].Payment.AmountVnd != 30000 || staff[0].Payment.Method != "transfer" || staff[0].Payment.ConfirmationID != "batch-1" || staff[0].DeliveredAt == "" {
		t.Fatalf("staff receipt: %+v %v", staff, err)
	}
	guest, err := reopened.ForGuest(ctx, link.Token)
	if err != nil || len(guest) != 1 || guest[0].Payment != nil || guest[0].DeliveredAt != "" || guest[0].SessionID != "" || guest[0].Status != "approved" {
		t.Fatalf("guest privacy: %+v %v", guest, err)
	}
}

func TestFreshQueueStartsPaused(t *testing.T) {
	ctx := context.Background()
	s, err := session.Open(ctx, t.TempDir(), time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	q, err := New(ctx, s)
	if err != nil {
		t.Fatal(err)
	}
	if accepting, err := q.Accepting(ctx); err != nil || accepting {
		t.Fatalf("fresh queue: %v %v", accepting, err)
	}
}

func TestCreateRequestVersionsAndRetry(t *testing.T) {
	ctx, s, q, _ := setup(t)
	_, l := issue(t, ctx, s)
	a := add(t, ctx, q, l, nil)
	data := jpg(t, 99)
	b := add(t, ctx, q, l, data)
	if a.ID == b.ID || a.Kind != "original" || b.Kind != "sticker" {
		t.Fatal(a, b)
	}
	var wg sync.WaitGroup
	for range 5 {
		wg.Go(func() {
			r, f, e := q.Add(ctx, l.Token, data)
			if e != nil || f || r.ID != b.ID {
				t.Errorf("duplicate %v %v %v", r, f, e)
			}
		})
	}
	wg.Wait()
	if err := q.Discard(ctx, b.ID); err != nil {
		t.Fatal(err)
	}
	reopened, e := New(ctx, s)
	if e != nil {
		t.Fatal(e)
	}
	r, f, e := reopened.Add(ctx, l.Token, data)
	if e != nil || f || r.ID != b.ID || r.Status != "discarded" {
		t.Fatal(r, f, e)
	}
	list, e := q.ForGuest(ctx, l.Token)
	if e != nil || len(list) != 2 {
		t.Fatal(list, e)
	}
}
func TestGuestRequestScope(t *testing.T) {
	ctx, s, q, now := setup(t)
	id, l := issue(t, ctx, s)
	_, other := issue(t, ctx, s)
	r := add(t, ctx, q, l, jpg(t, 20))
	if _, _, e := q.Add(ctx, l.Token, []byte("bad")); !errors.Is(e, session.ErrInvalidJPEG) {
		t.Fatal(e)
	}
	if _, _, e := q.Add(ctx, l.Token, make([]byte, session.MaxJPEGBytes+1)); !errors.Is(e, session.ErrInvalidJPEG) {
		t.Fatal(e)
	}
	if list, e := q.ForGuest(ctx, other.Token); e != nil || len(list) != 0 {
		t.Fatal(list, e)
	}
	if a, e := s.Resolve(ctx, l.Token); e != nil || !bytes.Equal(a.JPEG, jpg(t, 11)) {
		t.Fatal("overwrote original", e)
	}
	if err := s.Revoke(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, _, e := q.Add(ctx, l.Token, nil); !errors.Is(e, session.ErrUnavailable) {
		t.Fatal(e)
	}
	if _, e := q.ForGuest(ctx, l.Token); !errors.Is(e, session.ErrUnavailable) {
		t.Fatal(e)
	}
	if _, e := q.Preview(ctx, r.ID); !errors.Is(e, session.ErrUnavailable) {
		t.Fatal(e)
	}
	*now = other.ExpiresAt
	if _, _, e := q.Add(ctx, other.Token, nil); !errors.Is(e, session.ErrUnavailable) {
		t.Fatal(e)
	}
	if _, e := q.ForGuest(ctx, other.Token); !errors.Is(e, session.ErrUnavailable) {
		t.Fatal(e)
	}
}
func TestConfirmSelectedOnly(t *testing.T) {
	ctx, s, q, _ := setup(t)
	id, l := issue(t, ctx, s)
	a := add(t, ctx, q, l, nil)
	b := add(t, ctx, q, l, jpg(t, 50))
	c := add(t, ctx, q, l, jpg(t, 60))
	p := Payment{"payment-a", id, []string{b.ID, a.ID}, "cash", 20000}
	if _, e := q.Confirm(ctx, p); e != nil {
		t.Fatal(e)
	}
	p.RequestIDs = []string{a.ID, b.ID}
	if _, e := q.Confirm(ctx, p); e != nil {
		t.Fatal(e)
	}
	late := add(t, ctx, q, l, jpg(t, 70))
	list, e := q.ForGuest(ctx, l.Token)
	if e != nil {
		t.Fatal(e)
	}
	for _, r := range list {
		if (r.Status == "approved") != (r.ID == a.ID || r.ID == b.ID) {
			t.Fatal(list)
		}
	}
	if _, e := q.Confirm(ctx, Payment{"payment-b", id, []string{late.ID}, "transfer", 10000}); e != nil {
		t.Fatal(e)
	}
	if e := q.Discard(ctx, c.ID); e != nil {
		t.Fatal(e)
	}
	if _, e := s.Resolve(ctx, l.Token); e != nil {
		t.Fatal(e)
	}
}
func TestConfirmMissingOriginal(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	s, e := session.Open(ctx, dir, time.Now)
	if e != nil {
		t.Fatal(e)
	}
	defer s.Close()
	q, e := New(ctx, s)
	if e != nil {
		t.Fatal(e)
	}
	if e = q.SetAccepting(ctx, true); e != nil {
		t.Fatal(e)
	}
	id, l := issue(t, ctx, s)
	a := add(t, ctx, q, l, nil)
	b := add(t, ctx, q, l, jpg(t, 50))
	if e = os.Remove(filepath.Join(dir, id+".jpg")); e != nil {
		t.Fatal(e)
	}
	if _, e = q.Confirm(ctx, Payment{"test", id, []string{a.ID, b.ID}, "cash", 1000}); !errors.Is(e, session.ErrUnavailable) {
		t.Fatalf("accepted payment without selected original: %v", e)
	}
	items, e := q.ForStaff(ctx)
	if e != nil || len(items) != 2 {
		t.Fatal(items, e)
	}
	for _, r := range items {
		if r.Status != "waiting" {
			t.Fatal(items)
		}
	}
}

func TestConfirmConflicts(t *testing.T) {
	ctx, s, q, _ := setup(t)
	id, l := issue(t, ctx, s)
	_, other := issue(t, ctx, s)
	a := add(t, ctx, q, l, nil)
	b := add(t, ctx, q, l, jpg(t, 12))
	foreign := add(t, ctx, q, other, nil)
	dead := add(t, ctx, q, l, jpg(t, 13))
	if e := q.Discard(ctx, dead.ID); e != nil {
		t.Fatal(e)
	}
	for _, p := range []Payment{{"x", id, []string{a.ID, a.ID}, "cash", 1}, {"x", id, []string{a.ID, foreign.ID}, "cash", 1}, {"x", id, []string{a.ID, dead.ID}, "cash", 1}, {"x", id, []string{a.ID}, "cash", 0}, {"", id, []string{a.ID}, "cash", 1}, {"x", id, nil, "cash", 1}} {
		if _, e := q.Confirm(ctx, p); e == nil {
			t.Fatal("accepted", p)
		}
	}
	var wg sync.WaitGroup
	results := make(chan error, 2)
	for _, k := range []string{"x", "y"} {
		wg.Go(func() { _, e := q.Confirm(ctx, Payment{k, id, []string{a.ID, b.ID}, "transfer", 20000}); results <- e })
	}
	wg.Wait()
	close(results)
	ok := 0
	for e := range results {
		if e == nil {
			ok++
		} else if !errors.Is(e, session.ErrConflict) {
			t.Fatal(e)
		}
	}
	if ok != 1 {
		t.Fatal("accepted", ok)
	}
	if _, e := q.Confirm(ctx, Payment{"z", id, []string{a.ID}, "cash", 1}); !errors.Is(e, session.ErrConflict) {
		t.Fatal(e)
	}
	var count int
	if e := s.DB().QueryRow("SELECT count(*) FROM print_payments").Scan(&count); e != nil || count != 1 {
		t.Fatal(count, e)
	}
	if e := q.Discard(ctx, a.ID); !errors.Is(e, session.ErrConflict) {
		t.Fatal(e)
	}
}

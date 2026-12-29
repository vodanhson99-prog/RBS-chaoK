package session

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func sample(t *testing.T, value uint8) []byte {
	t.Helper()
	img := image.NewGray(image.Rect(0, 0, 16, 16))
	img.SetGray(0, 0, color.Gray{Y: value})
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func TestSaveAndRecover(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	original := sample(t, 255)
	other := sample(t, 64)
	s, err := Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	id, err := s.New(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Save(ctx, id, original); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Save(ctx, id, original); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Save(ctx, id, other); !errors.Is(err, ErrConflict) {
		t.Fatalf("overwrite: %v", err)
	}
	// Set up the state left when the process stops after replacing the filename, before marking ready.
	if _, err = s.db.Exec("UPDATE sessions SET state='staging' WHERE id=?", id); err != nil {
		t.Fatal(err)
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	link, err := s.Issue(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	a, err := s.Resolve(ctx, link.Token)
	if err != nil || !bytes.Equal(a.JPEG, original) {
		t.Fatalf("wrong recovered file: %v", err)
	}
	for _, name := range []string{"corrupt", "missing"} {
		t.Run(name, func(t *testing.T) {
			if name == "corrupt" {
				if err := os.WriteFile(filepath.Join(dir, id+".jpg"), other, 0600); err != nil {
					t.Fatal(err)
				}
			} else if err := os.Remove(filepath.Join(dir, id+".jpg")); err != nil {
				t.Fatal(err)
			}
			if _, err := s.Resolve(ctx, link.Token); !errors.Is(err, ErrUnavailable) {
				t.Fatalf("served bad file: %v", err)
			}
		})
	}
}

func TestRecoverSyncedPart(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	s, err := Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	id, err := s.New(ctx)
	if err != nil {
		t.Fatal(err)
	}
	data := sample(t, 120)
	if _, err = s.db.ExecContext(ctx, "UPDATE sessions SET state='staging',digest=? WHERE id=?", Digest(data), id); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(dir, id+".part"), data, 0600); err != nil {
		t.Fatal(err)
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	a, err := s.Asset(ctx, id)
	if err != nil || !bytes.Equal(data, a.JPEG) {
		t.Fatalf("lost a valid staged file: %v", err)
	}
	list, err := s.Sessions(ctx)
	if err != nil || len(list) != 1 || list[0].ID != id || list[0].Status != "unissued" {
		t.Fatalf("staff cannot recover unpublished photo: %v %v", list, err)
	}
}

func TestDeliveryWindow(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	original := sample(t, 220)
	now := time.Date(2026, 12, 29, 12, 0, 0, 0, time.UTC)
	clock := func() time.Time { return now }
	s, err := Open(ctx, dir, clock)
	if err != nil {
		t.Fatal(err)
	}
	id, err := s.New(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Issue(ctx, id); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("issued unsaved: %v", err)
	}
	if _, err = s.Save(ctx, id, original); err != nil {
		t.Fatal(err)
	}
	l, err := s.Issue(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if l.ExpiresAt.Sub(now) != 7*24*time.Hour {
		t.Fatalf("wrong window: %v", l)
	}
	if err = s.Close(); err != nil {
		t.Fatal(err)
	}
	now = now.Add(24 * time.Hour)
	s, err = Open(ctx, dir, clock)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	same, err := s.Issue(ctx, id)
	if err != nil || same != l {
		t.Fatalf("retry changed link: %v %v", same, err)
	}
	if err = s.Revoke(ctx, id); err != nil {
		t.Fatal(err)
	}
	if _, err = s.Issue(ctx, id); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("issued a revoked link: %v", err)
	}
	next, err := s.Reissue(ctx, id, "reissue-1")
	if err != nil || next.Token == l.Token || next.ExpiresAt != l.ExpiresAt {
		t.Fatalf("bad reissue: %v %v", next, err)
	}
	if _, err = s.Resolve(ctx, l.Token); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("old link works: %v", err)
	}
	if retry, e := s.Reissue(ctx, id, "reissue-1"); e != nil || retry != next {
		t.Fatalf("reissue retry changed link: %v %v", retry, e)
	}
	newest, e := s.Reissue(ctx, id, "reissue-2")
	if e != nil || newest.Token == next.Token {
		t.Fatal(newest, e)
	}
	if _, e = s.Reissue(ctx, id, "reissue-1"); !errors.Is(e, ErrConflict) {
		t.Fatalf("old operation rotated the link: %v", e)
	}
	next = newest
	now = l.ExpiresAt.Add(-time.Nanosecond)
	if _, err = s.Resolve(ctx, next.Token); err != nil {
		t.Fatal(err)
	}
	for _, delta := range []time.Duration{0, time.Nanosecond} {
		now = l.ExpiresAt.Add(delta)
		if _, err = s.Resolve(ctx, next.Token); !errors.Is(err, ErrUnavailable) {
			t.Fatalf("served at expiry: %v", err)
		}
		if _, err = s.Reissue(ctx, id, "reissue-1"); !errors.Is(err, ErrUnavailable) {
			t.Fatalf("reissued expired: %v", err)
		}
	}
}

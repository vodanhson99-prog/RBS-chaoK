package httpapp

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"rbs.local/booth/internal/session"
)

func TestDraftRecoveryHandlers(t *testing.T) {
	ctx := context.Background()
	s, err := session.Open(ctx, t.TempDir(), time.Now)
	if err != nil { t.Fatal(err) }
	defer s.Close()
	a := New(s, nil, Config{PublicOrigin: "https://public"})
	id, err := s.NewDraft(ctx, 2)
	if err != nil { t.Fatal(err) }
	var photo bytes.Buffer
	if err := jpeg.Encode(&photo, image.NewGray(image.Rect(0, 0, 2, 2)), nil); err != nil { t.Fatal(err) }
	for i := range 4 {
		if _, err := s.DraftSource(ctx, id, i, photo.Bytes(), false, ""); err != nil { t.Fatal(err) }
	}
	req := httptest.NewRequest("GET", "/", nil)
	req.SetPathValue("id", id)
	req.SetPathValue("index", "0")
	w := httptest.NewRecorder()
	a.draftSource(false)(w, req)
	if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), photo.Bytes()) { t.Fatalf("source: %d", w.Code) }
	w = httptest.NewRecorder()
	a.draftInfo(false)(w, req)
	var info struct { Uploaded int `json:"uploaded"`; Slots int `json:"slots"`; HasFinal bool `json:"hasFinal"`; Delivery json.RawMessage `json:"delivery"` }
	if err := json.Unmarshal(w.Body.Bytes(), &info); err != nil || info.Uploaded != 4 || info.Slots != 2 || info.HasFinal { t.Fatalf("metadata: %d %s", w.Code, w.Body) }
	if err := s.ClaimDraft(ctx, id, false, ""); err != nil { t.Fatal(err) }
	if _, err := s.Save(ctx, id, photo.Bytes()); err != nil { t.Fatal(err) }
	post := httptest.NewRequest("POST", "/", nil)
	post.SetPathValue("id", id)
	w = httptest.NewRecorder()
	a.draftResume(false)(w, post)
	if w.Code != 200 { t.Fatalf("resume: %d %s", w.Code, w.Body) }
	var delivery struct { URL string `json:"url"`; QR string `json:"qr"`; ExpiresAt string `json:"expiresAt"` }
	if err := json.Unmarshal(w.Body.Bytes(), &delivery); err != nil || delivery.URL == "" || delivery.QR == "" || delivery.ExpiresAt == "" { t.Fatalf("delivery: %s", w.Body) }
	w = httptest.NewRecorder()
	a.draftInfo(false)(w, req)
	if err := json.Unmarshal(w.Body.Bytes(), &info); err != nil || !info.HasFinal || len(info.Delivery) == 0 { t.Fatalf("restored: %d %s", w.Code, w.Body) }
	w = httptest.NewRecorder()
	a.draftClose(w, post)
	if w.Code != 409 { t.Fatalf("published close: %d", w.Code) }

	phoneID, err := s.NewDraft(ctx, 2)
	if err != nil { t.Fatal(err) }
	for i := range 4 {
		if _, err := s.DraftSource(ctx, phoneID, i, photo.Bytes(), false, ""); err != nil { t.Fatal(err) }
	}
	invite, err := s.DraftInvite(ctx, phoneID)
	if err != nil { t.Fatal(err) }
	if err := s.ClaimDraft(ctx, invite.Invite, true, "device"); err != nil { t.Fatal(err) }
	body := `{"reference":"` + session.DraftReference(phoneID) + `"}`
	recovery := httptest.NewRequest("POST", "/", strings.NewReader(body))
	recovery.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	a.draftRecover(w, recovery)
	var link struct { URL string `json:"url"`; QR string `json:"qr"` }
	if err := json.Unmarshal(w.Body.Bytes(), &link); err != nil || w.Code != 200 || !strings.HasPrefix(link.URL, "https://public/edit/") || link.QR == "" { t.Fatalf("recovery: %d %s", w.Code, w.Body) }
	if strings.HasSuffix(link.URL, invite.Invite) { t.Fatal("recovery reused old invite") }
}

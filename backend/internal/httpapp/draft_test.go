package httpapp

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"rbs.local/booth/internal/printrequests"
	"rbs.local/booth/internal/session"
)

func TestDraftFrameMetadata(t *testing.T) {
	ctx := context.Background()
	dir := t.TempDir()
	s, err := session.Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { s.Close() }()
	a := New(s, nil, Config{OperatorOrigin: "http://booth", PublicOrigin: "https://public", Password: "password"})
	var cookie *http.Cookie
	call := func(h http.Handler, method, path, body string, guest bool) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		if guest {
			r.Header.Set("Authorization", "Bearer "+strings.Repeat("a", 64))
		} else {
			r.Header.Set("Origin", "http://booth")
			if cookie != nil {
				r.AddCookie(cookie)
			}
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	op := a.Operator()
	login := call(op, "POST", "http://booth/api/login", `{"password":"password"}`, false)
	cookie = login.Result().Cookies()[0]
	for _, body := range []string{`{"slots":2,"frameId":"rbs-k42-six"}`, `{"slots":4,"frameId":"unknown"}`} {
		if w := call(op, "POST", "http://booth/api/booth/drafts", body, false); w.Code != http.StatusConflict {
			t.Fatalf("invalid frame: %d %s", w.Code, w.Body)
		}
	}
	create := call(op, "POST", "http://booth/api/booth/drafts", `{"slots":2,"frameId":"robotics-two-gray"}`, false)
	var created struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(create.Body.Bytes(), &created); err != nil || create.Code != http.StatusCreated {
		t.Fatalf("create: %d %s", create.Code, create.Body)
	}
	plain, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	d, err := s.Draft(ctx, created.ID, false, "")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s, err = session.Open(ctx, dir, time.Now)
	if err != nil {
		t.Fatal(err)
	}
	a = New(s, nil, Config{OperatorOrigin: "http://booth", PublicOrigin: "https://public", Password: "password"})
	op = a.Operator()
	login = call(op, "POST", "http://booth/api/login", `{"password":"password"}`, false)
	cookie = login.Result().Cookies()[0]
	for _, tc := range []struct {
		h           http.Handler
		path, frame string
		guest       bool
	}{
		{op, "http://booth/api/booth/drafts/" + created.ID, "robotics-two-gray", false},
		{a.Guest(), "/api/edit/" + d.Invite, "robotics-two-gray", true},
		{op, "http://booth/api/booth/drafts/" + plain, "", false},
	} {
		w := call(tc.h, "GET", tc.path, "", tc.guest)
		var meta struct {
			FrameID string `json:"frameId"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &meta); err != nil || w.Code != http.StatusOK || meta.FrameID != tc.frame {
			t.Fatalf("metadata %s: %d %s", tc.path, w.Code, w.Body)
		}
	}
}
func TestDraftPCDownloadAndPrint(t *testing.T) {
	ctx := context.Background()
	s, err := session.Open(ctx, t.TempDir(), time.Now)
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	q, err := printrequests.New(ctx, s)
	if err != nil {
		t.Fatal(err)
	}
	if err := q.SetAccepting(ctx, true); err != nil {
		t.Fatal(err)
	}
	a := New(s, q, Config{OperatorOrigin: "http://booth", PublicOrigin: "https://public", Password: "password"})
	call := func(method, path string, body []byte, cookie *http.Cookie) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "http://booth"+path, bytes.NewReader(body))
		r.Header.Set("Origin", "http://booth")
		r.Header.Set("Content-Type", "application/json")
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		a.Operator().ServeHTTP(w, r)
		return w
	}
	login := call("POST", "/api/login", []byte(`{"password":"password"}`), nil)
	cookie := login.Result().Cookies()[0]
	id, err := s.NewDraft(ctx, 2)
	if err != nil {
		t.Fatal(err)
	}
	var b bytes.Buffer
	if err = jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, 2, 2)), nil); err != nil {
		t.Fatal(err)
	}
	for i := range 4 {
		if _, err = s.DraftSource(ctx, id, i, b.Bytes(), false, ""); err != nil {
			t.Fatal(err)
		}
	}
	if err = s.ClaimDraft(ctx, id, false, ""); err != nil {
		t.Fatal(err)
	}
	base := "/api/booth/drafts/" + id
	if w := call("GET", base+"/download", nil, cookie); w.Code != 404 {
		t.Fatalf("unfinalized download: %d", w.Code)
	}
	if _, err = s.FinalDraft(ctx, id, false, "", b.Bytes()); err != nil {
		t.Fatal(err)
	}
	w := call("GET", base+"/download", nil, cookie)
	if w.Code != 200 || !bytes.Equal(w.Body.Bytes(), b.Bytes()) || !strings.HasPrefix(w.Header().Get("Content-Disposition"), "attachment;") {
		t.Fatalf("download: %d", w.Code)
	}
	first := call("POST", base+"/print-requests", nil, cookie)
	second := call("POST", base+"/print-requests", nil, cookie)
	if first.Code != 201 || second.Code != 200 || first.Body.String() != second.Body.String() {
		t.Fatalf("print retry: %d %d", first.Code, second.Code)
	}
}

func TestDraftPhoneFinal(t *testing.T) {
	now := time.Now()
	s, err := session.Open(context.Background(), t.TempDir(), func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	a := New(s, nil, Config{OperatorOrigin: "http://booth", PublicOrigin: "https://public", Password: "password", Assets: fstest.MapFS{"pickup.html": {Data: []byte("pickup")}}})
	var cookie *http.Cookie
	call := func(h http.Handler, method, path, origin, typ, auth string, body []byte) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, bytes.NewReader(body))
		r.Header.Set("Origin", origin)
		r.Header.Set("Content-Type", typ)
		if auth != "" {
			r.Header.Set("Authorization", "Bearer "+auth)
		}
		if cookie != nil && strings.HasPrefix(path, "http://booth") {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	op, guest := a.Operator(), a.Guest()
	login := call(op, "POST", "http://booth/api/login", "http://booth", "application/json", "", []byte(`{"password":"password"}`))
	cookie = login.Result().Cookies()[0]
	create := call(op, "POST", "http://booth/api/booth/drafts", "http://booth", "application/json", "", []byte(`{"slots":2}`))
	if create.Code != 201 {
		t.Fatalf("create: %d %s", create.Code, create.Body)
	}
	var d struct {
		ID string `json:"id"`
	}
	json.Unmarshal(create.Body.Bytes(), &d)
	var b bytes.Buffer
	jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, 2, 2)), nil)
	for _, i := range []string{"0", "1", "2", "3"} {
		w := call(op, "PUT", "http://booth/api/booth/drafts/"+d.ID+"/sources/"+i, "http://booth", "image/jpeg", "", b.Bytes())
		if w.Code != 204 {
			t.Fatalf("source: %d %s", w.Code, w.Body)
		}
	}
	inv := call(op, "POST", "http://booth/api/booth/drafts/"+d.ID+"/invite", "http://booth", "", "", nil)
	if inv.Code != 200 {
		t.Fatalf("invite: %d %s", inv.Code, inv.Body)
	}
	var link struct {
		URL       string `json:"url"`
		Reference string `json:"reference"`
	}
	json.Unmarshal(inv.Body.Bytes(), &link)
	if link.Reference != session.DraftReference(d.ID) {
		t.Fatalf("invite reference: %s", inv.Body)
	}
	token := strings.TrimPrefix(link.URL, "https://public/edit/")
	secret := strings.Repeat("a", 64)
	initial := call(guest, "GET", "/api/edit/"+token, "", "", secret, nil)
	var meta struct {
		Reference string `json:"reference"`
	}
	if err := json.Unmarshal(initial.Body.Bytes(), &meta); err != nil || initial.Code != 200 || meta.Reference != link.Reference {
		t.Fatalf("initial metadata: %d %s", initial.Code, initial.Body)
	}
	claim := call(guest, "POST", "/api/edit/"+token+"/claim", "https://public", "", secret, nil)
	if claim.Code != 204 {
		t.Fatalf("claim: %d %s", claim.Code, claim.Body)
	}
	other := call(guest, "GET", "/api/edit/"+token, "", "", strings.Repeat("b", 64), nil)
	var denied struct {
		Error     string `json:"error"`
		Reference string `json:"reference"`
	}
	if err := json.Unmarshal(other.Body.Bytes(), &denied); err != nil || other.Code != 403 || denied.Error != "claimed" || denied.Reference != link.Reference || strings.Contains(other.Body.String(), d.ID) {
		t.Fatalf("other: %d %s", other.Code, other.Body)
	}
	final := call(guest, "PUT", "/api/edit/"+token+"/final", "https://public", "image/jpeg", secret, b.Bytes())
	if final.Code != 200 {
		t.Fatalf("final: %d %s", final.Code, final.Body)
	}
	var delivered struct {
		URL string `json:"url"`
	}
	json.Unmarshal(final.Body.Bytes(), &delivered)
	info := call(guest, "GET", "/api/edit/"+token, "", "", secret, nil)
	var restored struct {
		URL string `json:"url"`
	}
	if err := json.Unmarshal(info.Body.Bytes(), &restored); err != nil || info.Code != 200 || restored.URL != delivered.URL {
		t.Fatalf("restored delivery: %d %s", info.Code, info.Body)
	}
	pickup := call(guest, "GET", strings.TrimPrefix(delivered.URL, "https://public")+"/image", "", "", "", nil)
	if pickup.Code != 200 || !bytes.Equal(pickup.Body.Bytes(), b.Bytes()) {
		t.Fatalf("pickup: %d", pickup.Code)
	}
	if err := s.Revoke(context.Background(), d.ID); err != nil {
		t.Fatal(err)
	}
	info = call(guest, "GET", "/api/edit/"+token, "", "", secret, nil)
	if info.Code != 404 {
		t.Fatalf("revoked info: %d", info.Code)
	}
}

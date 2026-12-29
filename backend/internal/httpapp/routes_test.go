package httpapp

import (
	"bytes"
	"context"
	"image"
	"image/jpeg"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"rbs.local/booth/internal/session"
)

func TestListenerIsolation(t *testing.T) {
	ctx := context.Background()
	now := time.Now()
	st, err := session.Open(ctx, t.TempDir(), func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	var buf bytes.Buffer
	if err = jpeg.Encode(&buf, image.NewGray(image.Rect(0, 0, 8, 8)), nil); err != nil {
		t.Fatal(err)
	}
	id, err := st.New(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = st.Save(ctx, id, buf.Bytes()); err != nil {
		t.Fatal(err)
	}
	link, err := st.Issue(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	var assets fs.FS = fstest.MapFS{"pickup.html": {Data: []byte("pickup")}, "booth.html": {Data: []byte("booth")}, "staff.html": {Data: []byte("staff")}, "guest/pickup.js": {Data: []byte("guest")}, "ops/staff.js": {Data: []byte("staff code")}}
	app := New(st, nil, Config{OperatorOrigin: "http://127.0.0.1:8010", PublicOrigin: "https://photos.example", Password: "sample-secret-long", StaffPassword: "staff-test-password", Assets: assets})
	check := func(h http.Handler, method, path, origin string, want int, body string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if origin != "" {
			r.Header.Set("Origin", origin)
		}
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s: %d want %d: %s", method, path, w.Code, want, w.Body)
		}
		return w
	}
	check(app.Guest(), "GET", "/guest/pickup.js", "", 200, "")
	for _, p := range []string{"/staff", "/booth", "/api/staff/sessions", "/ops/staff.js", "/guest/%2e%2e/ops/staff.js"} {
		check(app.Guest(), "GET", p, "", 404, "")
	}
	check(app.Guest(), "POST", "/api/booth/sessions", "https://photos.example", 404, "")
	check(app.Operator(), "GET", "http://127.0.0.1:8010/api/staff/sessions", "", 401, "")
	check(app.Operator(), "GET", "http://attack.example/api/staff/sessions", "", 421, "")
	check(app.Operator(), "POST", "http://127.0.0.1:8010/api/login", "https://attack.example", 403, `{"password":"sample-secret-long"}`)
	w := check(app.Operator(), "POST", "http://127.0.0.1:8010/api/login", "http://127.0.0.1:8010", 200, `{"password":"sample-secret-long"}`)
	cookies := w.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteStrictMode {
		t.Fatalf("bad cookie %v", cookies)
	}
	r := httptest.NewRequest("GET", "http://127.0.0.1:8010/api/staff/sessions", nil)
	r.AddCookie(cookies[0])
	w = httptest.NewRecorder()
	app.Operator().ServeHTTP(w, r)
	if w.Code != 401 {
		t.Fatal("booth session could access staff API")
	}
	w = check(app.Operator(), "POST", "http://127.0.0.1:8010/api/staff/login", "http://127.0.0.1:8010", 200, `{"password":"staff-test-password"}`)
	cookies = w.Result().Cookies()
	r = httptest.NewRequest("GET", "http://127.0.0.1:8010/api/staff/sessions", nil)
	r.AddCookie(cookies[0])
	w = httptest.NewRecorder()
	app.Operator().ServeHTTP(w, r)
	if w.Code != 200 || strings.Contains(w.Body.String(), link.Token) {
		t.Fatalf("staff response %s", w.Body)
	}
	for _, suffix := range []string{"", "/image", "/download"} {
		w := check(app.Guest(), "GET", "/p/"+link.Token+suffix, "", 200, "")
		if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("Referrer-Policy") != "no-referrer" {
			t.Fatal("missing privacy headers")
		}
		if suffix != "" && !bytes.Equal(buf.Bytes(), w.Body.Bytes()) {
			t.Fatal("served wrong photo")
		}
	}
	app = New(st, nil, Config{PublicOrigin: "https://photos.example", ReceiveOnly: true, Assets: assets})
	check(app.Guest(), "GET", "/p/"+link.Token+"/download", "", 200, "")
	check(app.Guest(), "POST", "/api/sessions/"+link.Token+"/print-requests", "https://photos.example", 404, "")
	now = link.ExpiresAt
	for _, suffix := range []string{"", "/image", "/download"} {
		check(app.Guest(), "GET", "/p/"+link.Token+suffix, "", 404, "")
	}
}

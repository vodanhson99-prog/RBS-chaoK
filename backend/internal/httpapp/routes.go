package httpapp

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	qrcode "github.com/skip2/go-qrcode"
	"rbs.local/booth/internal/printrequests"
	"rbs.local/booth/internal/session"
)

type Config struct {
	OperatorOrigin, PublicOrigin, Password, StaffPassword string
	ReceiveOnly                                           bool
	Assets                                                fs.FS
}
type App struct {
	store                   *session.Store
	queue                   *printrequests.Queue
	config                  Config
	password, staffPassword [32]byte
	mu                      sync.Mutex
	keys                    map[string]time.Time
	phoneSources            map[string]time.Time
}

func New(s *session.Store, q *printrequests.Queue, c Config) *App {
	return &App{store: s, queue: q, config: c, password: sha256.Sum256([]byte(c.Password)), staffPassword: sha256.Sum256([]byte(c.StaffPassword)), keys: make(map[string]time.Time), phoneSources: make(map[string]time.Time)}
}

func (a *App) Operator() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		http.Redirect(w, r, "/booth", http.StatusSeeOther)
	})
	m.HandleFunc("GET /booth", a.page("booth.html"))
	m.HandleFunc("GET /staff", a.page("staff.html"))
	m.Handle("GET /ops/", a.static("ops"))
	for _, prefix := range []string{"/api", "/api/staff"} {
		m.HandleFunc("POST "+prefix+"/login", a.login)
		m.HandleFunc("POST "+prefix+"/logout", a.authorize(a.logout))
		m.HandleFunc("GET "+prefix+"/operator", a.authorize(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
	}
	m.HandleFunc("GET /api/booth/ready", a.authorize(a.boothReady))
	m.HandleFunc("POST /api/booth/drafts", a.authorize(a.newDraft))
	m.HandleFunc("POST /api/booth/drafts/{id}/resume-capture", a.authorize(a.resumeCapture))
	m.HandleFunc("GET /api/staff/capture-settings", a.authorize(a.captureSettings))
	m.HandleFunc("PUT /api/staff/capture-settings", a.authorize(a.captureSettings))
	m.HandleFunc("GET /api/booth/drafts/{id}", a.authorize(a.draftInfo(false)))
	m.HandleFunc("PUT /api/booth/drafts/{id}/sources/{index}", a.authorize(a.draftSource(false)))
	m.HandleFunc("GET /api/booth/drafts/{id}/sources/{index}", a.authorize(a.draftSource(false)))
	m.HandleFunc("POST /api/booth/drafts/{id}/invite", a.authorize(a.draftInvite))
	m.HandleFunc("POST /api/booth/drafts/{id}/claim", a.authorize(a.draftClaim(false)))
	m.HandleFunc("POST /api/booth/drafts/{id}/cancel", a.authorize(a.draftCancel))
	m.HandleFunc("POST /api/booth/drafts/{id}/close", a.authorize(a.draftClose))
	m.HandleFunc("POST /api/booth/drafts/{id}/resume-final", a.authorize(a.draftResume(false)))
	m.HandleFunc("PUT /api/booth/drafts/{id}/final", a.authorize(a.draftFinal(false)))
	m.HandleFunc("GET /api/booth/drafts/{id}/download", a.authorize(a.draftDownload))
	m.HandleFunc("POST /api/booth/drafts/{id}/print-requests", a.authorize(a.draftPrint))
	m.HandleFunc("GET /api/booth/drafts/{id}/print-requests", a.authorize(a.draftPrintStatus))
	m.HandleFunc("POST /api/booth/sessions", a.authorize(a.newSession))
	m.HandleFunc("PUT /api/booth/sessions/{id}/photo", a.authorize(a.save))
	m.HandleFunc("POST /api/booth/sessions/{id}/issue", a.authorize(a.issue(false)))
	m.HandleFunc("POST /api/staff/drafts/recover", a.authorize(a.draftRecover))
	m.HandleFunc("GET /api/staff/sessions", a.authorize(a.sessions))
	m.HandleFunc("POST /api/staff/sessions/{id}/revoke", a.authorize(a.revoke))
	m.HandleFunc("POST /api/staff/sessions/{id}/reissue", a.authorize(a.issue(true)))
	if a.queue != nil {
		a.staffRoutes(m)
	}
	origin, _ := url.Parse(a.config.OperatorOrigin)
	return private(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if origin == nil || r.Host != origin.Host {
			http.Error(w, "Wrong host", 421)
			return
		}
		if isWrite(r) && r.Header.Get("Origin") != a.config.OperatorOrigin {
			http.Error(w, "Forbidden", 403)
			return
		}
		m.ServeHTTP(w, r)
	}))
}
func (a *App) Guest() http.Handler {
	m := http.NewServeMux()
	m.Handle("GET /guest/", a.static("guest"))
	m.HandleFunc("GET /edit/{invite}", a.editPage)
	m.HandleFunc("GET /api/edit/{invite}", a.draftInfo(true))
	m.HandleFunc("GET /api/edit/{invite}/sources/{index}", a.draftSource(true))
	m.HandleFunc("POST /api/edit/{invite}/claim", a.draftClaim(true))
	m.HandleFunc("PUT /api/edit/{invite}/final", a.draftFinal(true))
	m.HandleFunc("POST /api/edit/{invite}/resume-final", a.draftResume(true))
	m.HandleFunc("GET /p/{token}", a.pickup)
	m.HandleFunc("GET /p/{token}/image", a.image(false))
	m.HandleFunc("GET /p/{token}/download", a.image(true))
	m.HandleFunc("GET /api/pickup/{token}", a.pickupInfo)
	if a.queue != nil && !a.config.ReceiveOnly {
		a.guestRoutes(m)
	}
	return private(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if isWrite(r) && r.Header.Get("Origin") != a.config.PublicOrigin {
			http.Error(w, "Forbidden", 403)
			return
		}
		m.ServeHTTP(w, r)
	}))
}
func isWrite(r *http.Request) bool { return r.Method != http.MethodGet && r.Method != http.MethodHead }
func (a *App) static(dir string) http.Handler {
	assets, err := fs.Sub(a.config.Assets, dir)
	if err != nil {
		return http.NotFoundHandler()
	}
	return http.StripPrefix("/"+dir, http.FileServerFS(assets))
}
func private(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Robots-Tag", "noindex, nofollow")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
		next.ServeHTTP(w, r)
	})
}
func (a *App) page(name string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) { http.ServeFileFS(w, r, a.config.Assets, name) }
}
func (a *App) pickup(w http.ResponseWriter, r *http.Request) {
	if _, err := a.store.Resolve(r.Context(), r.PathValue("token")); err != nil {
		fail(w, err)
		return
	}
	a.page("pickup.html")(w, r)
}
func (a *App) markPhoneSource(invite string) {
	now := time.Now()
	a.mu.Lock()
	defer a.mu.Unlock()
	for key, until := range a.phoneSources {
		if !now.Before(until) {
			delete(a.phoneSources, key)
		}
	}
	a.phoneSources[invite] = now.Add(30 * time.Second)
}

func (a *App) phoneReceiving(invite string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	return time.Now().Before(a.phoneSources[invite])
}

func (a *App) boothReady(w http.ResponseWriter, r *http.Request) {
	u, err := url.Parse(a.config.PublicOrigin)
	if err != nil {
		fail(w, err)
		return
	}
	host := u.Hostname()
	ip := net.ParseIP(host)
	local := host == "localhost" || (ip != nil && ip.IsLoopback())
	accepting := false
	if a.queue != nil && !a.config.ReceiveOnly {
		var err error
		accepting, err = a.queue.Accepting(r.Context())
		if err != nil {
			fail(w, err)
			return
		}
	}
	short, err := a.store.ShortCapture(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]bool{"phoneLocal": local, "printAccepting": accepting, "shortCapture": short})
}
func (a *App) pickupInfo(w http.ResponseWriter, r *http.Request) {
	asset, err := a.store.Resolve(r.Context(), r.PathValue("token"))
	if err != nil {
		fail(w, err)
		return
	}
	available := a.queue != nil && !a.config.ReceiveOnly
	accepting := false
	if available {
		accepting, err = a.queue.Accepting(r.Context())
		if err != nil {
			fail(w, err)
			return
		}
	}
	expires, err := a.store.PickupExpiry(r.Context(), r.PathValue("token"))
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]any{"printAvailable": available, "printAccepting": accepting, "reference": asset.SessionID[:8], "expiresAt": expires})
}
func (a *App) image(download bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		asset, err := a.store.Resolve(r.Context(), r.PathValue("token"))
		if err != nil {
			fail(w, err)
			return
		}
		if download {
			w.Header().Set("Content-Disposition", `attachment; filename="RBS-photobooth.jpg"`)
		}
		sendJPEG(w, asset.JPEG)
	}
}
func (a *App) newSession(w http.ResponseWriter, r *http.Request) {
	id, err := a.store.New(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 201, map[string]string{"id": id})
}
func (a *App) save(w http.ResponseWriter, r *http.Request) {
	if !a.legacySession(w, r) {
		return
	}
	data, err := jpegBody(w, r)
	if err == nil {
		_, err = a.store.Save(r.Context(), r.PathValue("id"), data)
	}
	if err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(204)
}
func (a *App) issue(replace bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !replace && !a.legacySession(w, r) {
			return
		}
		var d session.Delivery
		var err error
		if replace {
			var body struct {
				Operation string `json:"operation"`
			}
			if !decode(w, r, &body) {
				return
			}
			d, err = a.store.Reissue(r.Context(), r.PathValue("id"), body.Operation)
		} else {
			d, err = a.store.Issue(r.Context(), r.PathValue("id"))
		}
		if err != nil {
			fail(w, err)
			return
		}
		link := a.config.PublicOrigin + "/p/" + d.Token
		png, err := qrcode.Encode(link, qrcode.Medium, 256)
		if err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, struct {
			URL       string    `json:"url"`
			ExpiresAt time.Time `json:"expiresAt"`
			QR        []byte    `json:"qr"`
		}{link, d.ExpiresAt, png})
	}
}
func (a *App) revoke(w http.ResponseWriter, r *http.Request) {
	if err := a.store.Revoke(r.Context(), r.PathValue("id")); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(204)
}
func (a *App) sessions(w http.ResponseWriter, r *http.Request) {
	rows, err := a.store.Sessions(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, rows)
}

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Password string `json:"password"`
	}
	if !decode(w, r, &payload) {
		return
	}
	sum := sha256.Sum256([]byte(payload.Password))
	secret, expected := a.config.Password, a.password
	if staff(r) {
		secret, expected = a.config.StaffPassword, a.staffPassword
	}
	if secret == "" || subtle.ConstantTimeCompare(sum[:], expected[:]) != 1 {
		http.Error(w, "Unauthorized", 401)
		return
	}
	key, now := rand.Text(), time.Now()
	expires := now.Add(8 * time.Hour)
	a.mu.Lock()
	for k, expiry := range a.keys {
		if !now.Before(expiry) {
			delete(a.keys, k)
		}
	}
	a.keys[cookieName(r)+key] = expires
	a.mu.Unlock()
	a.cookie(w, r, key, 8*60*60)
	reply(w, 200, map[string]bool{"signedIn": true})
}
func (a *App) logout(w http.ResponseWriter, r *http.Request) {
	c, _ := r.Cookie(cookieName(r))
	a.mu.Lock()
	delete(a.keys, cookieName(r)+c.Value)
	a.mu.Unlock()
	a.cookie(w, r, "", -1)
	w.WriteHeader(204)
}
func (a *App) authorize(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		name := cookieName(r)
		c, err := r.Cookie(name)
		if err != nil {
			http.Error(w, "Unauthorized", 401)
			return
		}
		a.mu.Lock()
		expires := a.keys[name+c.Value]
		a.mu.Unlock()
		if !time.Now().Before(expires) {
			http.Error(w, "Unauthorized", 401)
			return
		}
		next(w, r)
	}
}
func staff(r *http.Request) bool { return strings.HasPrefix(r.URL.Path, "/api/staff/") }
func cookieName(r *http.Request) string {
	if staff(r) {
		return "rbs_staff"
	}
	return "rbs_booth"
}
func (a *App) cookie(w http.ResponseWriter, r *http.Request, key string, maxAge int) {
	path := "/api/"
	if staff(r) {
		path = "/api/staff/"
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName(r), Value: key, Path: path, MaxAge: maxAge, HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: strings.HasPrefix(a.config.OperatorOrigin, "https://")})
}
func contentType(r *http.Request) string {
	typ, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	return typ
}
func decode(w http.ResponseWriter, r *http.Request, dst any) bool {
	if contentType(r) != "application/json" {
		http.Error(w, "Expected JSON", 415)
		return false
	}
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
	d.DisallowUnknownFields()
	if d.Decode(dst) != nil || d.Decode(new(any)) != io.EOF {
		http.Error(w, "Invalid JSON", 400)
		return false
	}
	return true
}
func jpegBody(w http.ResponseWriter, r *http.Request) ([]byte, error) {
	if contentType(r) != "image/jpeg" {
		return nil, session.ErrInvalidJPEG
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, session.MaxJPEGBytes))
	if err == nil && len(b) == 0 {
		err = session.ErrInvalidJPEG
	}
	return b, err
}
func sendJPEG(w http.ResponseWriter, b []byte) {
	w.Header().Set("Content-Type", "image/jpeg")
	_, _ = w.Write(b)
}
func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, err error) {
	var tooLarge *http.MaxBytesError
	switch {
	case errors.Is(err, session.ErrUnavailable):
		http.Error(w, "Link hoặc ảnh không còn khả dụng.", 404)
	case errors.Is(err, session.ErrForbidden):
		http.Error(w, "Forbidden", 403)
	case errors.Is(err, session.ErrConflict):
		http.Error(w, "Dữ liệu đã đổi. Kiểm tra lại trước khi tiếp tục.", 409)
	case errors.As(err, &tooLarge):
		http.Error(w, "Ảnh vượt giới hạn dung lượng.", 413)
	case errors.Is(err, session.ErrInvalidJPEG), errors.Is(err, printrequests.ErrInvalid):
		http.Error(w, "Dữ liệu không hợp lệ.", 400)
	default:
		http.Error(w, "Không thể hoàn tất. Thử lại sau.", 500)
	}
}

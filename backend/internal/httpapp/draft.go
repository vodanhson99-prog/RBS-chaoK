package httpapp

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	qrcode "github.com/skip2/go-qrcode"
	"rbs.local/booth/internal/session"
)

func (a *App) legacySession(w http.ResponseWriter, r *http.Request) bool {
	draft, err := a.store.IsDraft(r.Context(), r.PathValue("id"))
	if err != nil {
		fail(w, err)
		return false
	}
	if draft {
		fail(w, session.ErrConflict)
		return false
	}
	return true
}
func device(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if !strings.HasPrefix(h, "Bearer ") {
		return ""
	}
	v := strings.TrimPrefix(h, "Bearer ")
	if len(v) != 64 {
		return ""
	}
	for _, c := range v {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return ""
		}
	}
	return v
}
func draftKey(r *http.Request, guest bool) string {
	if guest {
		return r.PathValue("invite")
	}
	return r.PathValue("id")
}
func guestDevice(w http.ResponseWriter, r *http.Request, guest bool) (string, bool) {
	if !guest {
		return "", true
	}
	d := device(r)
	if d == "" {
		http.Error(w, "Forbidden", 403)
		return "", false
	}
	return d, true
}
func (a *App) newDraft(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Slots   int    `json:"slots"`
		FrameID string `json:"frameId"`
		Capture bool   `json:"capture"`
	}
	if !decode(w, r, &body) {
		return
	}
	create := a.store.NewFramedDraft
	if body.Capture {
		create = a.store.NewCaptureDraft
	}
	id, err := create(r.Context(), body.Slots, body.FrameID)
	if err != nil {
		fail(w, err)
		return
	}
	if body.Capture {
		d, err := a.store.Draft(r.Context(), id, false, "")
		if err != nil {
			fail(w, err)
			return
		}
		reply(w, 201, map[string]any{"id": id, "total": d.Total, "writeEpoch": d.Epoch})
		return
	}
	reply(w, 201, map[string]string{"id": id})
}
func (a *App) editPage(w http.ResponseWriter, r *http.Request) {
	if _, err := a.store.Draft(r.Context(), r.PathValue("invite"), true, ""); err != nil && err != session.ErrForbidden {
		fail(w, err)
		return
	}
	a.page("pickup.html")(w, r)
}
func (a *App) draftInfo(guest bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		dev, ok := guestDevice(w, r, guest)
		if !ok {
			return
		}
		d, err := a.store.Draft(r.Context(), draftKey(r, guest), guest, dev)
		if err != nil {
			if guest && err == session.ErrForbidden && d.Claimed == "phone" {
				reply(w, http.StatusForbidden, map[string]string{"error": "claimed", "reference": session.DraftReference(d.ID)})
				return
			}
			fail(w, err)
			return
		}
		var claimed any
		if d.Claimed != "" {
			claimed = d.Claimed
		}
		result := map[string]any{"claimed": claimed, "slots": d.Slots, "frameId": d.FrameID, "hasFinal": d.HasFinal}
		result["total"] = d.Total
		if !guest {
			result["uploaded"] = d.Uploaded
			result["writeEpoch"] = d.Epoch
			result["recoveryPending"] = d.RecoveryPending()
			result["phoneReceiving"] = a.phoneReceiving(d.Invite)
		}
		if guest {
			result["reference"] = session.DraftReference(d.ID)
		}
		if (guest && d.Claimed == "phone") || (!guest && d.Claimed == "pc") {
			delivery, err := a.store.DraftDelivery(r.Context(), draftKey(r, guest), guest, dev)
			if err == nil {
				if guest {
					result["url"] = a.config.PublicOrigin + "/p/" + delivery.Token
				} else {
					value, err := a.draftDeliveryValue(delivery)
					if err != nil {
						fail(w, err)
						return
					}
					result["delivery"] = value
				}
			} else if err != session.ErrUnavailable {
				fail(w, err)
				return
			}
		}
		reply(w, 200, result)
	}
}
func (a *App) draftSource(guest bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		dev, ok := guestDevice(w, r, guest)
		if !ok {
			return
		}
		idx, err := strconv.Atoi(r.PathValue("index"))
		if err != nil {
			fail(w, session.ErrUnavailable)
			return
		}
		var data []byte
		if !guest && r.Method != http.MethodGet {
			data, err = jpegBody(w, r)
			if err != nil {
				fail(w, err)
				return
			}
		}
		if header := r.Header.Get("X-Capture-Epoch"); !guest && data != nil && header != "" {
			epoch, parseErr := strconv.Atoi(header)
			if parseErr != nil || epoch < 1 {
				http.Error(w, "Invalid capture epoch", 400)
				return
			}
			if operation := r.Header.Get("X-Capture-Replacement"); operation != "" {
				err = a.store.ReplaceCaptureSource(r.Context(), draftKey(r, false), idx, epoch, operation, data)
			} else {
				err = a.store.WriteCaptureSource(r.Context(), draftKey(r, false), idx, data, epoch)
			}
		} else {
			data, err = a.store.DraftSource(r.Context(), draftKey(r, guest), idx, data, guest, dev)
		}
		if err != nil {
			fail(w, err)
			return
		}
		if guest || r.Method == http.MethodGet {
			if guest && r.Method == http.MethodGet {
				a.markPhoneSource(draftKey(r, guest))
			}
			sendJPEG(w, data)
		} else {
			w.WriteHeader(204)
		}
	}
}
func (a *App) resumeCapture(w http.ResponseWriter, r *http.Request) {
	d, indices, err := a.store.ResumeCapture(r.Context(), r.PathValue("id"))
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]any{"savedIndices": indices, "writeEpoch": d.Epoch})
}

func (a *App) captureSettings(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodPut {
		var body struct {
			Short *bool `json:"short"`
		}
		if !decode(w, r, &body) {
			return
		}
		if body.Short == nil {
			http.Error(w, "Missing short setting", 400)
			return
		}
		if err := a.store.SetShortCapture(r.Context(), *body.Short); err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, body)
		return
	}
	short, err := a.store.ShortCapture(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]bool{"short": short})
}

func (a *App) draftInvite(w http.ResponseWriter, r *http.Request) {
	d, err := a.store.DraftInvite(r.Context(), r.PathValue("id"))
	if err != nil {
		fail(w, err)
		return
	}
	link := a.config.PublicOrigin + "/edit/" + d.Invite
	png, err := qrcode.Encode(link, qrcode.Medium, 256)
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]any{"url": link, "qr": png, "reference": session.DraftReference(d.ID)})
}
func (a *App) draftClaim(guest bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		dev, ok := guestDevice(w, r, guest)
		if !ok {
			return
		}
		if err := a.store.ClaimDraft(r.Context(), draftKey(r, guest), guest, dev); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(204)
	}
}
func (a *App) draftCancel(w http.ResponseWriter, r *http.Request) {
	if err := a.store.CancelDraft(r.Context(), r.PathValue("id")); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(204)
}
func (a *App) draftClose(w http.ResponseWriter, r *http.Request) {
	if err := a.store.CloseDraft(r.Context(), r.PathValue("id")); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) draftRecover(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Reference string `json:"reference"`
	}
	if !decode(w, r, &body) {
		return
	}
	d, err := a.store.RecoverDraft(r.Context(), body.Reference)
	if err != nil {
		fail(w, err)
		return
	}
	link := a.config.PublicOrigin + "/edit/" + d.Invite
	png, err := qrcode.Encode(link, qrcode.Medium, 256)
	if err != nil {
		fail(w, err)
		return
	}
	reply(w, 200, map[string]any{"url": link, "qr": png})
}

func (a *App) draftResume(guest bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		dev, ok := guestDevice(w, r, guest)
		if !ok {
			return
		}
		d, err := a.store.ResumeDraft(r.Context(), draftKey(r, guest), guest, dev)
		if err != nil {
			fail(w, err)
			return
		}
		value, err := a.draftDeliveryValue(d)
		if err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, value)
	}
}

func (a *App) draftDeliveryValue(d session.Delivery) (any, error) {
	link := a.config.PublicOrigin + "/p/" + d.Token
	png, err := qrcode.Encode(link, qrcode.Medium, 256)
	if err != nil {
		return nil, err
	}
	return struct {
		URL       string    `json:"url"`
		ExpiresAt time.Time `json:"expiresAt"`
		QR        []byte    `json:"qr"`
	}{link, d.ExpiresAt, png}, nil
}

func (a *App) draftPrintStatus(w http.ResponseWriter, r *http.Request) {
	if a.queue == nil || a.config.ReceiveOnly {
		http.NotFound(w, r)
		return
	}
	d, err := a.store.DraftDelivery(r.Context(), r.PathValue("id"), false, "")
	if err != nil {
		fail(w, err)
		return
	}
	requests, err := a.queue.ForGuest(r.Context(), d.Token)
	if err != nil {
		fail(w, err)
		return
	}
	for _, request := range requests {
		if request.Kind == "original" {
			reply(w, 200, request)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) draftDownload(w http.ResponseWriter, r *http.Request) {
	d, err := a.store.DraftDelivery(r.Context(), r.PathValue("id"), false, "")
	if err != nil {
		fail(w, err)
		return
	}
	asset, err := a.store.Resolve(r.Context(), d.Token)
	if err != nil {
		fail(w, err)
		return
	}
	w.Header().Set("Content-Disposition", `attachment; filename="RBS-photobooth.jpg"`)
	sendJPEG(w, asset.JPEG)
}

func (a *App) draftPrint(w http.ResponseWriter, r *http.Request) {
	if a.queue == nil || a.config.ReceiveOnly {
		http.NotFound(w, r)
		return
	}
	d, err := a.store.DraftDelivery(r.Context(), r.PathValue("id"), false, "")
	if err != nil {
		fail(w, err)
		return
	}
	v, created, err := a.queue.Add(r.Context(), d.Token, nil)
	if err != nil {
		fail(w, err)
		return
	}
	status := 200
	if created {
		status = 201
	}
	reply(w, status, v)
}

func (a *App) draftFinal(guest bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		dev, ok := guestDevice(w, r, guest)
		if !ok {
			return
		}
		data, err := jpegBody(w, r)
		if err != nil {
			fail(w, err)
			return
		}
		d, err := a.store.FinalDraft(r.Context(), draftKey(r, guest), guest, dev, data)
		if err != nil {
			fail(w, err)
			return
		}
		value, err := a.draftDeliveryValue(d)
		if err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, value)
	}
}

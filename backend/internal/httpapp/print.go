package httpapp

import (
	"net/http"

	"rbs.local/booth/internal/printrequests"
)

func (a *App) guestRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/sessions/{token}/print-requests", func(w http.ResponseWriter, r *http.Request) {
		v, e := a.queue.ForGuest(r.Context(), r.PathValue("token"))
		if e != nil {
			fail(w, e)
			return
		}
		reply(w, 200, v)
	})
	m.HandleFunc("POST /api/sessions/{token}/print-requests", func(w http.ResponseWriter, r *http.Request) {
		var b []byte
		switch contentType(r) {
		case "application/json":
			var p struct {
				Kind string `json:"kind"`
			}
			if !decode(w, r, &p) {
				return
			}
			if p.Kind != "original" {
				fail(w, printrequests.ErrInvalid)
				return
			}
		case "image/jpeg":
			var e error
			b, e = jpegBody(w, r)
			if e != nil {
				fail(w, e)
				return
			}
		default:
			http.Error(w, "Unsupported format", 415)
			return
		}
		v, created, e := a.queue.Add(r.Context(), r.PathValue("token"), b)
		if e != nil {
			fail(w, e)
			return
		}
		status := 200
		if created {
			status = 201
		}
		reply(w, status, v)
	})
}
func (a *App) staffRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/staff/print-settings", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		accepting, err := a.queue.Accepting(r.Context())
		if err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, map[string]bool{"accepting": accepting})
	}))
	m.HandleFunc("PUT /api/staff/print-settings", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Accepting *bool `json:"accepting"`
		}
		if !decode(w, r, &p) {
			return
		}
		if p.Accepting == nil {
			fail(w, printrequests.ErrInvalid)
			return
		}
		if err := a.queue.SetAccepting(r.Context(), *p.Accepting); err != nil {
			fail(w, err)
			return
		}
		reply(w, 200, map[string]bool{"accepting": *p.Accepting})
	}))
	m.HandleFunc("POST /api/staff/print-requests/{id}/deliver", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		if err := a.queue.Deliver(r.Context(), r.PathValue("id")); err != nil {
			fail(w, err)
			return
		}
		w.WriteHeader(204)
	}))
	m.HandleFunc("GET /api/staff/print-requests", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		list, e := a.queue.ForStaff(r.Context())
		if e != nil {
			fail(w, e)
			return
		}
		reply(w, 200, list)
	}))
	m.HandleFunc("GET /api/staff/print-requests/{id}/download", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		b, e := a.queue.Download(r.Context(), id)
		if e != nil {
			fail(w, e)
			return
		}
		w.Header().Set("Content-Disposition", "attachment; filename=RBS-print-"+id[:min(8, len(id))]+".jpg")
		sendJPEG(w, b)
	}))
	m.HandleFunc("GET /api/staff/print-requests/{id}/preview", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		b, e := a.queue.Preview(r.Context(), r.PathValue("id"))
		if e != nil {
			fail(w, e)
			return
		}
		sendJPEG(w, b)
	}))
	m.HandleFunc("POST /api/staff/print-requests/{id}/discard", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		if e := a.queue.Discard(r.Context(), r.PathValue("id")); e != nil {
			fail(w, e)
			return
		}
		w.WriteHeader(204)
	}))
	m.HandleFunc("POST /api/staff/print-payments", a.authorize(func(w http.ResponseWriter, r *http.Request) {
		var p printrequests.Payment
		if !decode(w, r, &p) {
			return
		}
		v, e := a.queue.Confirm(r.Context(), p)
		if e != nil {
			fail(w, e)
			return
		}
		reply(w, 200, v)
	}))
}

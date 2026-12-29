package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"rbs.local/booth/internal/httpapp"
	"rbs.local/booth/internal/printrequests"
	"rbs.local/booth/internal/session"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	dir := flag.String("data", "rbs-data", "private data directory")
	assets := flag.String("assets", "../web/dist-app", "production frontend directory")
	operator := flag.String("operator", "127.0.0.1:8120", "loopback operator address")
	guest := flag.String("guest", "127.0.0.1:8121", "loopback guest address")
	public := flag.String("public-origin", "", "guest HTTPS origin or loopback HTTP for local tests")
	receive := flag.Bool("receive-only", false, "start only the guest download listener")
	flag.Parse()
	if *public == "" {
		*public = "http://" + *guest
	}
	u, err := url.Parse(*public)
	if err != nil || u.Hostname() == "" || u.User != nil || u.Fragment != "" || u.RawQuery != "" || u.ForceQuery || u.Path != "" || len(*public) > 300 || u.String() != *public || (u.Scheme != "https" && (u.Scheme != "http" || !loopback(u.Hostname()))) {
		return errors.New("public origin must be HTTPS (or loopback HTTP for testing), with no path")
	}
	if (u.Scheme == "https" && u.Port() == "443") || (u.Scheme == "http" && u.Port() == "80") {
		return errors.New("omit the default port from public origin")
	}
	if u.Host != strings.ToLower(u.Host) {
		return errors.New("public origin host must be lowercase")
	}
	pass, staffPass := os.Getenv("RBS_OPERATOR_PASSWORD"), os.Getenv("RBS_STAFF_PASSWORD")
	if !*receive && (len(pass) < 12 || len(staffPass) < 12 || pass == staffPass) {
		return errors.New("set distinct RBS_OPERATOR_PASSWORD and RBS_STAFF_PASSWORD, each at least 12 bytes")
	}
	dirPath, err := filepath.Abs(*dir)
	if err != nil {
		return err
	}
	assetPath, err := filepath.Abs(*assets)
	if err != nil {
		return err
	}
	assetPath, err = filepath.EvalSymlinks(assetPath)
	if err != nil {
		return err
	}
	if err = os.MkdirAll(dirPath, 0700); err != nil {
		return err
	}
	dirPath, err = filepath.EvalSymlinks(dirPath)
	if err != nil {
		return err
	}
	if rel, err := filepath.Rel(assetPath, dirPath); err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return errors.New("data must be outside frontend assets")
	}
	entries := []string{"pickup.html"}
	if !*receive {
		entries = append(entries, "booth.html", "staff.html")
	}
	for _, entry := range entries {
		st, e := os.Stat(filepath.Join(assetPath, entry))
		if e != nil || !st.Mode().IsRegular() {
			return fmt.Errorf("missing frontend %s; run npm run build from the repo root", entry)
		}
	}
	guestListener, err := listen(*guest)
	if err != nil {
		return err
	}
	defer guestListener.Close()
	var opListener net.Listener
	if !*receive {
		opListener, err = listen(*operator)
		if err != nil {
			return err
		}
		defer opListener.Close()
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	store, err := session.Open(ctx, dirPath, time.Now)
	if err != nil {
		return err
	}
	defer store.Close()
	var q *printrequests.Queue
	if !*receive {
		q, err = printrequests.New(ctx, store)
		if err != nil {
			return err
		}
	}
	app := httpapp.New(store, q, httpapp.Config{OperatorOrigin: "http://" + *operator, PublicOrigin: *public, Password: pass, StaffPassword: staffPass, ReceiveOnly: *receive, Assets: os.DirFS(assetPath)})
	servers := []*http.Server{}
	results := make(chan error, 2)
	start := func(listener net.Listener, h http.Handler) {
		s := &http.Server{Handler: h, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 45 * time.Second, WriteTimeout: 60 * time.Second, IdleTimeout: 60 * time.Second, ErrorLog: log.New(os.Stderr, "RBS HTTP: ", 0)}
		servers = append(servers, s)
		go func() { results <- s.Serve(listener) }()
	}
	start(guestListener, app.Guest())
	log.Printf("Guest listener: %s", guestListener.Addr())
	if opListener != nil {
		start(opListener, app.Operator())
		log.Printf("Operator: http://%s/booth", opListener.Addr())
	}
	select {
	case <-ctx.Done():
	case err = <-results:
		if errors.Is(err, http.ErrServerClosed) {
			err = nil
		}
	}
	done, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for _, s := range servers {
		if e := s.Shutdown(done); e != nil {
			_ = s.Close()
			err = errors.Join(err, e)
		}
	}
	return err
}
func listen(addr string) (net.Listener, error) {
	host, _, err := net.SplitHostPort(addr)
	if err != nil || net.ParseIP(host) == nil || !loopback(host) {
		return nil, errors.New("listeners must use an explicit loopback IP and port")
	}
	return net.Listen("tcp", addr)
}
func loopback(host string) bool { return host == "localhost" || net.ParseIP(host).IsLoopback() }

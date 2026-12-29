package session

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	_ "embed"
	"encoding/hex"
	"errors"
	"image/jpeg"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

//go:embed schema.sql
var schema string

const MaxJPEGBytes = 12 << 20

var (
	ErrConflict    = errors.New("conflict with saved version")
	ErrUnavailable = errors.New("asset unavailable")
	ErrInvalidJPEG = errors.New("invalid JPEG")
)

type Asset struct {
	SessionID string
	JPEG      []byte
}
type Store struct {
	db     *sql.DB
	dir    string
	now    func() time.Time
	writes sync.Mutex
	drafts sync.Mutex
}

func Open(ctx context.Context, dir string, clock func() time.Time) (*Store, error) {
	dir, err := filepath.Abs(dir)
	if err != nil {
		return nil, err
	}
	if err = os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	path := filepath.ToSlash(filepath.Join(dir, "booth.sqlite"))
	if runtime.GOOS == "windows" {
		path = "/" + path
	}
	dsn := url.URL{Scheme: "file", Path: path, RawQuery: "_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_pragma=synchronous(FULL)"}
	db, err := sql.Open("sqlite", dsn.String())
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	s := &Store{db: db, dir: dir, now: clock}
	if _, err = db.ExecContext(ctx, schema); err == nil {
		err = s.Recover(ctx)
	}
	if err != nil {
		db.Close()
		return nil, err
	}
	return s, nil
}

func (s *Store) Close() error   { return s.db.Close() }
func (s *Store) DB() *sql.DB    { return s.db }
func (s *Store) Now() time.Time { return s.now().UTC() }

func (s *Store) New(ctx context.Context) (string, error) {
	id := rand.Text()
	_, err := s.db.ExecContext(ctx, "INSERT INTO sessions(id) VALUES (?)", id)
	return id, err
}

func ValidateJPEG(data []byte) error {
	if len(data) == 0 || len(data) > MaxJPEGBytes {
		return ErrInvalidJPEG
	}
	cfg, err := jpeg.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || int64(cfg.Width)*int64(cfg.Height) > 12_000_000 {
		return ErrInvalidJPEG
	}
	if _, err = jpeg.Decode(bytes.NewReader(data)); err != nil {
		return ErrInvalidJPEG
	}
	return nil
}

func Digest(data []byte) string { sum := sha256.Sum256(data); return hex.EncodeToString(sum[:]) }

func (s *Store) Save(ctx context.Context, id string, data []byte) (Asset, error) {
	s.writes.Lock()
	defer s.writes.Unlock()
	var state string
	var digest sql.NullString
	err := s.db.QueryRowContext(ctx, "SELECT state,digest FROM sessions WHERE id=?", id).Scan(&state, &digest)
	if err != nil {
		return Asset{}, absent(err)
	}
	next := Digest(data)
	if digest.Valid && next != digest.String {
		return Asset{}, ErrConflict
	}
	if state == "ready" {
		return s.load(id, next)
	}
	if err = ValidateJPEG(data); err != nil {
		return Asset{}, err
	}
	if state == "empty" {
		if _, err = s.db.ExecContext(ctx, "UPDATE sessions SET state='staging',digest=? WHERE id=?", next, id); err != nil {
			return Asset{}, err
		}
	}
	if err = s.writeJPEG(id, data); err != nil {
		return Asset{}, err
	}
	if _, err = s.db.ExecContext(ctx, "UPDATE sessions SET state='ready' WHERE id=?", id); err != nil {
		return Asset{}, err
	}
	return Asset{SessionID: id, JPEG: data}, nil
}

func (s *Store) writeJPEG(id string, data []byte) error {
	tmp := filepath.Join(s.dir, id+".part")
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	err = errors.Join(err, f.Close())
	if err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return s.promote(id)
}

func (s *Store) promote(id string) error {
	if err := os.Rename(filepath.Join(s.dir, id+".part"), filepath.Join(s.dir, id+".jpg")); err != nil {
		return err
	}
	// Windows does not provide the same directory fsync through os.File.Sync.
	if runtime.GOOS == "windows" {
		return nil
	}
	d, err := os.Open(s.dir)
	if err != nil {
		return err
	}
	defer d.Close()
	return d.Sync()
}

func (s *Store) load(id, digest string) (Asset, error) {
	return s.loadFile(id, digest, ".jpg")
}

func (s *Store) loadFile(id, digest, suffix string) (Asset, error) {
	f, err := os.Open(filepath.Join(s.dir, id+suffix))
	if errors.Is(err, os.ErrNotExist) {
		return Asset{}, ErrUnavailable
	}
	if err != nil {
		return Asset{}, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, MaxJPEGBytes+1))
	if err != nil {
		return Asset{}, err
	}
	if len(data) > MaxJPEGBytes || Digest(data) != digest {
		return Asset{}, ErrUnavailable
	}
	return Asset{SessionID: id, JPEG: data}, nil
}

func (s *Store) Asset(ctx context.Context, id string) (Asset, error) {
	var digest string
	if err := s.db.QueryRowContext(ctx, "SELECT digest FROM sessions WHERE id=? AND state='ready'", id).Scan(&digest); err != nil {
		return Asset{}, absent(err)
	}
	return s.load(id, digest)
}

func (s *Store) Recover(ctx context.Context) error {
	s.writes.Lock()
	defer s.writes.Unlock()
	rows, err := s.db.QueryContext(ctx, "SELECT id,digest FROM sessions WHERE state='staging'")
	if err != nil {
		return err
	}
	defer rows.Close()
	type pending struct{ id, digest string }
	var staged []pending
	for rows.Next() {
		var p pending
		if err = rows.Scan(&p.id, &p.digest); err != nil {
			return err
		}
		staged = append(staged, p)
	}
	if err = rows.Err(); err != nil {
		return err
	}
	for _, p := range staged {
		_, err = s.load(p.id, p.digest)
		if errors.Is(err, ErrUnavailable) {
			if _, err = s.loadFile(p.id, p.digest, ".part"); err == nil {
				if err = s.promote(p.id); err != nil {
					return err
				}
			}
		}
		if err == nil {
			if _, err = s.db.ExecContext(ctx, "UPDATE sessions SET state='ready' WHERE id=?", p.id); err != nil {
				return err
			}
		} else if !errors.Is(err, ErrUnavailable) {
			return err
		}
		if err = os.Remove(filepath.Join(s.dir, p.id+".part")); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return nil
}

func absent(err error) error {
	if errors.Is(err, sql.ErrNoRows) {
		return ErrUnavailable
	}
	return err
}

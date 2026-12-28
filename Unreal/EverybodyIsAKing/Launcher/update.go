// Package greenlands installs immutable game directories. GitHub release access
// grants code distribution rights. The asset digest protects against corruption.
package greenlands

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const Repo = "spinthariscope/everybodyisaking"
const Bundle = "EverybodyIsAKing-Win64.zip"
const Player = "KingLauncher.exe"
const Game = "EverybodyIsAKing.exe"
const MaxBytes = 2 << 30
const latest = "https://api.github.com/repos/" + Repo + "/releases/latest"

var tagRE = regexp.MustCompile(`^greenlands-[0-9]{8}-[0-9]{6}$`)
var dirRE = regexp.MustCompile(`^build-[a-zA-Z0-9]+$`)

type Asset struct {
	Name   string
	Size   int64
	Digest string
	URL    string `json:"browser_download_url"`
}
type Release struct {
	Tag        string `json:"tag_name"`
	Draft      bool
	Prerelease bool
	Assets     []Asset
}
type Install struct{ Tag, Folder, Digest string }
type History struct{ Current, Previous Install }
type Status func(string, int)
type Updater struct {
	Home   string
	Client *http.Client
	Notify Status
}

func (i Install) Path(home string) string { return filepath.Join(home, i.Folder, Game) }
func (i Install) Valid(home string) bool {
	if !dirRE.MatchString(i.Folder) || !tagRE.MatchString(i.Tag) {
		return false
	}
	return validate(filepath.Join(home, i.Folder)) == nil
}
func validate(dir string) error {
	for _, sub := range []string{Game, "EverybodyIsAKing/Binaries/Win64", "EverybodyIsAKing/Content/Paks"} {
		info, e := os.Stat(filepath.Join(dir, sub))
		if e != nil {
			return e
		}
		if sub == Game && (!info.Mode().IsRegular() || info.Size() == 0) {
			return errors.New("invalid game executable")
		}
		if sub != Game && !info.IsDir() {
			return errors.New("game folder is missing")
		}
	}
	for _, pat := range []string{"EverybodyIsAKing/Binaries/Win64/EverybodyIsAKing*.exe", "EverybodyIsAKing/Content/Paks/*.pak"} {
		files, e := fs.Glob(os.DirFS(dir), pat)
		if e != nil || len(files) == 0 {
			return fmt.Errorf("missing game component %s", pat)
		}
	}
	return nil
}
func (u Updater) Installed() History {
	var h History
	b, e := os.ReadFile(filepath.Join(u.Home, "installed.json"))
	if e != nil || json.Unmarshal(b, &h) != nil {
		return History{}
	}
	if !h.Current.Valid(u.Home) {
		h.Current = h.Previous
		h.Previous = Install{}
	}
	if !h.Current.Valid(u.Home) {
		return History{}
	}
	return h
}
func (u Updater) get(ctx context.Context, url string) (*http.Response, error) {
	req, e := http.NewRequestWithContext(ctx, "GET", url, nil)
	if e != nil {
		return nil, e
	}
	req.Header.Set("User-Agent", "Greenlands-Windows/1.0")
	if url == latest {
		req.Header.Set("Accept", "application/vnd.github+json")
		req.Header.Set("Cache-Control", "no-cache")
	}
	r, e := u.Client.Do(req)
	if e != nil {
		return nil, e
	}
	if r.StatusCode != 200 {
		r.Body.Close()
		if r.StatusCode == 404 && url == latest {
			return nil, errors.New("No Windows release yet. Ask the host to publish the game.")
		}
		return nil, fmt.Errorf("GitHub returned HTTP %d. Try again later.", r.StatusCode)
	}
	return r, nil
}
func (u Updater) lookup() (Release, Asset, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
	defer cancel()
	var r Release
	res, e := u.get(ctx, latest)
	if e != nil {
		return r, Asset{}, e
	}
	defer res.Body.Close()
	if e = json.NewDecoder(io.LimitReader(res.Body, 2<<20)).Decode(&r); e != nil {
		return r, Asset{}, e
	}
	if r.Draft || r.Prerelease || !tagRE.MatchString(r.Tag) {
		return r, Asset{}, errors.New("Latest release is not a Greenlands Windows build.")
	}
	for _, a := range r.Assets {
		if a.Name != Bundle {
			continue
		}
		want := "https://github.com/" + Repo + "/releases/download/" + r.Tag + "/" + Bundle
		if !strings.EqualFold(a.URL, want) || a.Size <= 0 || a.Size >= MaxBytes {
			return r, a, errors.New("Unexpected release address or file size.")
		}
		b, e := hex.DecodeString(strings.TrimPrefix(a.Digest, "sha256:"))
		if e != nil || len(b) != 32 || !strings.HasPrefix(a.Digest, "sha256:") {
			return r, a, errors.New("GitHub has not provided a valid SHA-256 digest.")
		}
		return r, a, nil
	}
	return r, Asset{}, errors.New("No Windows archive on the latest release.")
}

type progress struct {
	received, total int64
	last            int
	notify          Status
}

func (p *progress) Write(b []byte) (int, error) {
	p.received += int64(len(b))
	pct := int(100 * p.received / p.total)
	if pct != p.last {
		p.last = pct
		p.notify(fmt.Sprintf("Downloading   %d / %d MB", p.received/1000000, p.total/1000000), pct)
	}
	return len(b), nil
}
func (u Updater) download(a Asset, path string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Minute)
	defer cancel()
	res, e := u.get(ctx, a.URL)
	if e != nil {
		return e
	}
	defer res.Body.Close()
	f, e := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	hash := sha256.New()
	n, e := io.Copy(io.MultiWriter(f, hash, &progress{total: a.Size, notify: u.Notify}), io.LimitReader(res.Body, a.Size+1))
	closeErr := f.Close()
	if e != nil {
		return e
	}
	if closeErr != nil {
		return closeErr
	}
	if n != a.Size || "sha256:"+hex.EncodeToString(hash.Sum(nil)) != a.Digest {
		return errors.New("Download failed verification. Previous version kept.")
	}
	return nil
}
func extract(path, dir string) error {
	z, e := zip.OpenReader(path)
	if e != nil {
		return e
	}
	defer z.Close()
	if len(z.File) > 100000 {
		return errors.New("too many files")
	}
	root, e := os.OpenRoot(dir)
	if e != nil {
		return e
	}
	defer root.Close()
	remaining := uint64(12 << 30)
	for _, entry := range z.File {
		name := filepath.FromSlash(entry.Name)
		if !filepath.IsLocal(name) || strings.ContainsAny(entry.Name, ":\\") || strings.Contains("/"+entry.Name+"/", "/../") || entry.UncompressedSize64 > remaining {
			return errors.New("unsafe archive path or size")
		}
		if entry.FileInfo().IsDir() {
			continue
		}
		if !entry.Mode().IsRegular() {
			return errors.New("unexpected link in game archive")
		}
		remaining -= entry.UncompressedSize64
		if e = root.MkdirAll(filepath.Dir(name), 0755); e != nil {
			return e
		}
		in, e := entry.Open()
		if e != nil {
			return e
		}
		out, e := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if e != nil {
			in.Close()
			return e
		}
		_, e = io.Copy(out, in)
		in.Close()
		closeErr := out.Close()
		if e != nil {
			return e
		}
		if closeErr != nil {
			return closeErr
		}
	}
	return validate(dir)
}
func (u Updater) Update() (Install, error) {
	old := u.Installed()
	r, a, e := u.lookup()
	if e != nil {
		return old.Current, e
	}
	if old.Current.Digest == a.Digest {
		return old.Current, nil
	}
	if e = os.MkdirAll(u.Home, 0700); e != nil {
		return old.Current, e
	}
	tmp, e := os.MkdirTemp(u.Home, "stage-")
	if e != nil {
		return old.Current, e
	}
	defer os.RemoveAll(tmp)
	file := filepath.Join(tmp, Bundle)
	if e = u.download(a, file); e != nil {
		return old.Current, e
	}
	u.Notify("Unpacking verified build...", 100)
	dest, e := os.MkdirTemp(u.Home, "build-")
	if e != nil {
		return old.Current, e
	}
	keep := false
	defer func() {
		if !keep {
			os.RemoveAll(dest)
		}
	}()
	if e = extract(file, dest); e != nil {
		return old.Current, e
	}
	next := Install{r.Tag, filepath.Base(dest), a.Digest}
	data, e := json.Marshal(History{next, old.Current})
	if e != nil {
		return old.Current, e
	}
	pointer := filepath.Join(tmp, "next.json")
	if e = os.WriteFile(pointer, data, 0600); e != nil {
		return old.Current, e
	}
	if e = os.Rename(pointer, filepath.Join(u.Home, "installed.json")); e != nil {
		return old.Current, e
	}
	keep = true
	if old.Previous.Folder != old.Current.Folder && old.Previous.Valid(u.Home) {
		os.RemoveAll(filepath.Join(u.Home, old.Previous.Folder))
	}
	return next, nil
}

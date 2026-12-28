package greenlands

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"testing"
)

type server struct {
	rel   Release
	zip   []byte
	count int
	code  int
}

func (s *server) RoundTrip(req *http.Request) (*http.Response, error) {
	data := s.zip
	code := 200
	if req.URL.String() == latest {
		data, _ = json.Marshal(s.rel)
		code = s.code
	} else if req.URL.String() == s.rel.Assets[0].URL {
		s.count++
	} else {
		return nil, fmt.Errorf("unexpected URL")
	}
	return &http.Response{StatusCode: code, Body: io.NopCloser(bytes.NewReader(data)), Header: make(http.Header), Request: req}, nil
}
func (s *server) release(n int, b []byte) {
	tag := fmt.Sprintf("greenlands-20261228-01020%d", n)
	a := Asset{Bundle, int64(len(b)), fmt.Sprintf("sha256:%x", sha256.Sum256(b)), "https://github.com/" + Repo + "/releases/download/" + tag + "/" + Bundle}
	s.rel = Release{Tag: tag, Assets: []Asset{a}}
	s.zip = b
	s.code = 200
}
func sample(t *testing.T, n string) []byte {
	t.Helper()
	d := t.TempDir()
	for _, p := range []string{Game, "EverybodyIsAKing/Binaries/Win64/EverybodyIsAKing.exe", "EverybodyIsAKing/Content/Paks/maps.pak", "Engine/Extras/Redist/en-us/UEPrereqSetup_x64.exe", "EverybodyIsAKing/Saved/save.txt", "EverybodyIsAKing/Binaries/Win64/symbols.pdb"} {
		path := filepath.Join(d, p)
		if e := os.MkdirAll(filepath.Dir(path), 0755); e != nil {
			t.Fatal(e)
		}
		if e := os.WriteFile(path, []byte(n), 0644); e != nil {
			t.Fatal(e)
		}
	}
	p := filepath.Join(t.TempDir(), Bundle)
	if e := Archive(d, p); e != nil {
		t.Fatal(e)
	}
	b, e := os.ReadFile(p)
	if e != nil {
		t.Fatal(e)
	}
	return b
}
func testClient(t *testing.T, s *server) Updater {
	return Updater{Home: t.TempDir(), Client: &http.Client{Transport: s}, Notify: func(string, int) {}}
}
func TestUpgradeAndRecovery(t *testing.T) {
	s := new(server)
	u := testClient(t, s)
	s.release(1, sample(t, "first"))
	v1, e := u.Update()
	if e != nil || !v1.Valid(u.Home) {
		t.Fatal(e)
	}
	for _, p := range []string{"EverybodyIsAKing/Saved/save.txt", "EverybodyIsAKing/Binaries/Win64/symbols.pdb"} {
		if _, e := os.Stat(filepath.Join(u.Home, v1.Folder, p)); !os.IsNotExist(e) {
			t.Fatal("unexpected personal files")
		}
	}
	if _, e = u.Update(); e != nil || s.count != 1 {
		t.Fatal("downloaded matching build")
	}
	s.release(2, sample(t, "second"))
	v2, e := u.Update()
	if e != nil || v1 == v2 || u.Installed().Previous != v1 {
		t.Fatal(e)
	}
	s.code = 503
	if got, e := u.Update(); got != v2 || e == nil {
		t.Fatal("offline fallback")
	}
	s.release(3, sample(t, "third"))
	s.zip[0] ^= 1
	if got, e := u.Update(); e == nil || got != v2 {
		t.Fatal("bad hash accepted")
	}
	s.zip = s.zip[:15]
	if got, e := u.Update(); e == nil || got != v2 {
		t.Fatal("short download accepted")
	}
	if e = os.Remove(v2.Path(u.Home)); e != nil {
		t.Fatal(e)
	}
	if u.Installed().Current != v1 {
		t.Fatal("missing exe rollback")
	}
}
func TestBadPackage(t *testing.T) {
	s := new(server)
	u := testClient(t, s)
	for _, n := range []string{"../outside", "/absolute", "C:/victim.exe", "bad\\file", "no-exe.txt"} {
		var b bytes.Buffer
		z := zip.NewWriter(&b)
		w, _ := z.Create(n)
		w.Write([]byte("test"))
		z.Close()
		s.release(1, b.Bytes())
		if got, e := u.Update(); e == nil || got.Folder != "" {
			t.Fatal(n)
		}
	}
	entries, e := os.ReadDir(u.Home)
	if e != nil || len(entries) > 0 {
		t.Fatal(entries, e)
	}
}
func TestReleasePolicy(t *testing.T) {
	s := new(server)
	u := testClient(t, s)
	for _, edit := range []func(*Release){func(r *Release) { r.Prerelease = true }, func(r *Release) { r.Draft = true }, func(r *Release) { r.Assets[0].URL = "https://wrong.invalid/file" }, func(r *Release) { r.Assets[0].Digest = "" }, func(r *Release) { r.Assets[0].Size = MaxBytes }, func(r *Release) { r.Tag = "../malformed" }} {
		s.release(1, []byte("1"))
		edit(&s.rel)
		if _, e := u.Update(); e == nil || s.count != 0 {
			t.Fatal("unsafe release accepted")
		}
	}
}

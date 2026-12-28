package greenlands

import (
	"archive/zip"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// Only package the UAT staging directory. No project, launcher credentials or local saves.
func Archive(stage, output string) error {
	if err := validate(stage); err != nil {
		return err
	}
	file, e := os.OpenFile(output, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	success := false
	defer func() {
		if !success {
			file.Close()
			os.Remove(output)
		}
	}()
	z := zip.NewWriter(file)
	e = filepath.WalkDir(stage, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if strings.EqualFold(d.Name(), "Saved") {
				return filepath.SkipDir
			}
			return nil
		}
		if !d.Type().IsRegular() {
			return fmt.Errorf("unexpected file: %s", path)
		}
		rel, err := filepath.Rel(stage, path)
		if err != nil {
			return err
		}
		name := filepath.ToSlash(rel)
		switch strings.ToLower(filepath.Ext(name)) {
		case ".pdb", ".log", ".key", ".pem", ".dmp", ".uproject":
			return nil
		}
		method := uint16(zip.Deflate)
		switch strings.ToLower(filepath.Ext(name)) {
		case ".pak", ".ucas", ".utoc":
			method = zip.Store
		}
		w, err := z.CreateHeader(&zip.FileHeader{Name: name, Method: method})
		if err != nil {
			return err
		}
		f, err := os.Open(path)
		if err != nil {
			return err
		}
		defer f.Close()
		_, err = io.Copy(w, f)
		return err
	})
	if e != nil {
		return e
	}
	if e = z.Close(); e != nil {
		return e
	}
	if e = file.Close(); e != nil {
		return e
	}
	info, e := os.Stat(output)
	if e != nil {
		return e
	}
	if info.Size() >= MaxBytes {
		return fmt.Errorf("game archive exceeds the 2 GiB asset limit")
	}
	success = true
	return nil
}

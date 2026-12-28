package main

import (
	"bufio"
	"fmt"
	"greenlands"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

func main() {
	if e := run(); e != nil {
		fmt.Println("Publish stopped:", e)
		os.Exit(1)
	}
}
func run() error {
	if len(os.Args) != 2 {
		return fmt.Errorf("please use Publish.cmd from the launcher kit")
	}
	var stage string
	e := filepath.WalkDir(os.Args[1], func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() && d.Name() == greenlands.Game && filepath.Base(filepath.Dir(p)) != "Win64" {
			stage = filepath.Dir(p)
			return filepath.SkipAll
		}
		return nil
	})
	if e != nil {
		return e
	}
	if stage == "" {
		return fmt.Errorf("couldn't find %s in %s", greenlands.Game, os.Args[1])
	}
	kit, e := os.Getwd()
	if e != nil {
		return e
	}
	tag := "greenlands-" + time.Now().UTC().Format("20060102-150405")
	out := filepath.Join(kit, "Releases", tag)
	if e = os.MkdirAll(out, 0755); e != nil {
		return e
	}
	zipPath := filepath.Join(out, greenlands.Bundle)
	fmt.Println("Creating", zipPath)
	if e = greenlands.Archive(stage, zipPath); e != nil {
		return e
	}
	exe := filepath.Join(kit, greenlands.Player)
	b, e := os.ReadFile(exe)
	if e != nil {
		return e
	}
	copyPath := filepath.Join(out, greenlands.Player)
	if e = os.WriteFile(copyPath, b, 0755); e != nil {
		return e
	}
	notes := "Download KingLauncher.exe to install and play on Windows x64. The launcher checks for game updates each time it opens."
	reader := bufio.NewReader(os.Stdin)
	fmt.Println("Press Enter to test this package. Type SKIP to skip the playtest.")
	v, _ := reader.ReadString('\n')
	if strings.TrimSpace(v) == "" {
		cmd := exec.Command(filepath.Join(stage, greenlands.Game), "-windowed", "-ResX=1280", "-ResY=800")
		cmd.Dir = stage
		fmt.Println("Close the test game when ready.")
		if e = cmd.Run(); e != nil {
			return fmt.Errorf("test launch failed: %w", e)
		}
	}
	fmt.Println("The game and launcher will be PUBLIC on github.com/" + greenlands.Repo + ".")
	fmt.Print("Type PUBLISH to release this build, or press Enter to keep it local: ")
	v, _ = reader.ReadString('\n')
	if strings.TrimSpace(v) != "PUBLISH" {
		fmt.Println("Kept local:", out)
		return nil
	}
	if gh, e := exec.LookPath("gh"); e == nil && exec.Command(gh, "auth", "status", "--hostname", "github.com").Run() == nil {
		cmd := exec.Command(gh, "release", "create", tag, zipPath, copyPath, "--repo", "github.com/"+greenlands.Repo, "--target", "main", "--title", "The Greenlands / "+tag, "--notes", notes, "--latest")
		cmd.Stdout = os.Stdout
		cmd.Stderr = os.Stderr
		cmd.Stdin = os.Stdin
		if e = cmd.Run(); e != nil {
			return fmt.Errorf("check the release page for a draft before retrying. Files: %s", out)
		}
		fmt.Println("Published! Share https://github.com/" + greenlands.Repo + "/releases/latest/download/" + greenlands.Player)
		return nil
	}
	fmt.Println("Finish in the GitHub page. Create the tag", tag, "on main. Attach BOTH files from", out)
	fmt.Println("Set as latest, leave pre-release unchecked and click Publish release.")
	fmt.Println("Then share https://github.com/" + greenlands.Repo + "/releases/latest/download/" + greenlands.Player)
	exec.Command("explorer.exe", out).Start()
	return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", "https://github.com/"+greenlands.Repo+"/releases/new?tag="+tag).Start()
}

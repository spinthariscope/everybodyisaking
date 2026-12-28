//go:build windows

package main

import (
	"fmt"
	"greenlands"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

type rect struct{ L, T, R, B int32 }
type point struct{ X, Y int32 }
type message struct {
	Wnd     uintptr
	ID      uint32
	W, L    uintptr
	Time    uint32
	Pt      point
	Private uint32
}
type class struct {
	Style                         uint32
	Callback                      uintptr
	ClassExtra, WindowExtra       int32
	Instance, Icon, Cursor, Brush uintptr
	Menu, Name                    *uint16
}
type paint struct {
	DC           uintptr
	Erase        int32
	Area         rect
	Restore, Inc int32
	Unused       [32]byte
}
type drawItem struct {
	Type, ID, Item, Action, State uint32
	Wnd, DC                       uintptr
	Area                          rect
	Data                          uintptr
}
type event struct {
	status  string
	pct     int
	done    bool
	install greenlands.Install
	err     error
}

var (
	user                   = syscall.NewLazyDLL("user32.dll")
	gdi                    = syscall.NewLazyDLL("gdi32.dll")
	kernel                 = syscall.NewLazyDLL("kernel32.dll")
	window, instance, edit uintptr
	buttons                [6]uintptr
	fonts                  = map[int]uintptr{}
	inbox                  = make(chan event, 150)
	status                 = "Connecting to the Greenlands..."
	detail                 = "Checking for updates"
	percent                = 0
	busy                   = true
	current                greenlands.Install
	updater                greenlands.Updater
	lanText                = "Join a host on this network using their local IPv4 address."
	lastErr                error
)

func str(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(strings.ReplaceAll(s, "\x00", ""))
	return p
}

//go:uintptrescapes
func call(d *syscall.LazyDLL, n string, a ...uintptr) uintptr {
	v, _, _ := d.NewProc(n).Call(a...)
	return v
}

//go:uintptrescapes
func ui(n string, a ...uintptr) uintptr { return call(user, n, a...) }

//go:uintptrescapes
func g(n string, a ...uintptr) uintptr { return call(gdi, n, a...) }
func rgb(c uint32) uintptr             { return uintptr((c&255)<<16 | c&0xff00 | c>>16) }
func fill(dc uintptr, c uint32, x, y, w, h int32) {
	b := g("CreateSolidBrush", rgb(c))
	a := rect{x, y, x + w, y + h}
	ui("FillRect", dc, uintptr(unsafe.Pointer(&a)), b)
	g("DeleteObject", b)
}
func font(n int) uintptr {
	if fonts[n] == 0 {
		weight := uintptr(500)
		if n > 17 {
			weight = 750
		}
		face := str("Segoe UI")
		fonts[n] = g("CreateFontW", uintptr(-n), 0, 0, 0, weight, 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(face)))
		runtime.KeepAlive(face)
	}
	return fonts[n]
}
func text(dc uintptr, s string, n int, c uint32, area rect, center bool) {
	t := str(s)
	old := g("SelectObject", dc, font(n))
	g("SetBkMode", dc, 1)
	g("SetTextColor", dc, rgb(c))
	flags := uintptr(0x20 | 4 | 0x8000 | 0x800)
	if center {
		flags |= 1
	}
	ui("DrawTextW", dc, uintptr(unsafe.Pointer(t)), ^uintptr(0), uintptr(unsafe.Pointer(&area)), flags)
	runtime.KeepAlive(t)
	g("SelectObject", dc, old)
}
func poly(dc uintptr, c uint32, v ...point) {
	b := g("CreateSolidBrush", rgb(c))
	ob := g("SelectObject", dc, b)
	op := g("SelectObject", dc, g("GetStockObject", 8))
	g("Polygon", dc, uintptr(unsafe.Pointer(&v[0])), uintptr(len(v)))
	runtime.KeepAlive(v)
	g("SelectObject", dc, op)
	g("SelectObject", dc, ob)
	g("DeleteObject", b)
}

const cream = 0xfff0cb
const gold = 0xffc95c
const mint = 0x73e4bf
const muted = 0xc1d7d7
const ink = 0x102030

func scene(dc uintptr) {
	fill(dc, ink, 0, 0, 760, 462)
	fill(dc, 0x21445a, 0, 0, 760, 163)
	g("SetDCPenColor", dc, rgb(gold))
	for i := int32(0); i < 45; i++ {
		fill(dc, 0x92cbd4, (i*137)%760, (i*47)%119, 2, 2)
	}
	poly(dc, 0x406877, point{0, 140}, point{163, 119}, point{313, 146}, point{473, 92}, point{515, 108}, point{707, 45}, point{760, 80}, point{760, 165}, point{0, 165})
	fill(dc, 0xf9ac64, 525, 43, 54, 54)
	for _, a := range []int32{540, 596, 652} {
		h := int32(66)
		if a == 596 {
			h = 35
		}
		fill(dc, 0xeeb676, a, h, 41, 120-h)
		fill(dc, cream, a, h, 24, 120-h)
		fill(dc, ink, a+10, h+11, 7, 16)
		poly(dc, 0xd54c4e, point{a - 6, h}, point{a + 20, h - 39}, point{a + 47, h})
	}
	fill(dc, 0xffdb9e, 560, 90, 115, 33)
	fill(dc, ink, 602, 99, 22, 24)
	fill(dc, cream, 614, 0, 3, 22)
	poly(dc, gold, point{617, 3}, point{652, 8}, point{617, 17})
	poly(dc, 0x318677, point{0, 165}, point{492, 128}, point{635, 114}, point{760, 150}, point{760, 165})
	for _, a := range []int32{425, 465, 494, 704, 731, 755} {
		y := int32(159)
		poly(dc, 0x143643, point{a - 26, y}, point{a, y - 54 - a%37}, point{a + 26, y})
	}
	poly(dc, ink, point{0, 138}, point{300, 149}, point{543, 151}, point{760, 135}, point{760, 167}, point{0, 167})
	poly(dc, gold, point{36, 46}, point{57, 63}, point{72, 34}, point{88, 63}, point{109, 46}, point{101, 89}, point{44, 89})
	fill(dc, gold, 45, 93, 55, 6)
	text(dc, "THE   GREENLANDS", 15, mint, rect{131, 25, 440, 53}, false)
	text(dc, "Everybody Is a King", 34, cream, rect{129, 49, 510, 102}, false)
	text(dc, "WINDOWS     /     1 - 4 PLAYERS", 14, muted, rect{35, 108, 418, 137}, false)
	text(dc, status, 21, cream, rect{34, 171, 607, 206}, false)
	text(dc, detail, 16, muted, rect{35, 204, 720, 231}, false)
	fill(dc, 0x324757, 35, 240, 690, 5)
	if percent > 0 {
		fill(dc, mint, 35, 240, int32(690*percent/100), 5)
	}
	text(dc, "PLAY", 15, gold, rect{35, 262, 260, 287}, false)
	text(dc, "HOST ADDRESS", 15, gold, rect{408, 262, 710, 287}, false)
	text(dc, lanText, 16, muted, rect{35, 352, 735, 383}, false)
	fill(dc, 0x294154, 35, 398, 690, 1)
	text(dc, "Game updates are checked on launch.", 15, muted, rect{35, 409, 395, 449}, false)
}
func drawButton(d *drawItem) {
	i := d.ID
	if i < 1 || i > 5 {
		return
	}
	c, fg := uint32(0x294558), uint32(cream)
	if i == 1 {
		c = gold
		fg = ink
	}
	if d.State&4 != 0 {
		c = 0x203443
		fg = 0x859ba3
	} else if d.State&1 != 0 {
		c = mint
		fg = ink
	}
	r := d.Area
	fill(d.DC, c, 0, 0, r.R, r.B)
	labels := []string{"", "Play solo", "Host LAN", "Join LAN", "Check again", "Previous build"}
	text(d.DC, labels[i], 17, fg, r, true)
	if d.State&16 != 0 {
		ui("DrawFocusRect", d.DC, uintptr(unsafe.Pointer(&r)))
	}
}
func box(s string) {
	p, t := str(s), str("Everybody Is a King")
	ui("MessageBoxW", window, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(t)), 0x40)
	runtime.KeepAlive(p)
	runtime.KeepAlive(t)
}
func refresh() {
	for i := 1; i <= 5; i++ {
		on := uintptr(0)
		if !busy && (i == 4 || current.Folder != "") && (i != 5 || updater.Installed().Previous.Valid(updater.Home)) {
			on = 1
		}
		ui("EnableWindow", buttons[i], on)
	}
	ui("InvalidateRect", window, 0, 0)
}
func emit(v event) { inbox <- v; ui("PostMessageW", window, 0x8001, 0, 0) }
func check() {
	if busy {
		return
	}
	busy = true
	status = "Checking for updates..."
	detail = "Connecting to GitHub Releases"
	percent = 0
	refresh()
	go func() { i, e := updater.Update(); emit(event{done: true, install: i, err: e}) }()
}
func handle() {
	v := <-inbox
	status = v.status
	percent = v.pct
	detail = "Keep this window open while the game installs."
	if v.done {
		busy = false
		current = v.install
		lastErr = v.err
		if current.Folder != "" {
			status = "Ready to play"
			detail = current.Tag + "    /    Up to date"
			percent = 100
		}
		if v.err != nil {
			if current.Folder != "" {
				status = "Playing installed build   /   " + current.Tag
				detail = "Update unavailable. Click here for details."
			} else {
				status = "Could not install the game"
				detail = v.err.Error()
			}
		}
	}
	refresh()
}
func start(id int) {
	if id == 4 {
		check()
		return
	}
	if id == 6 {
		if lastErr != nil {
			box(lastErr.Error())
		}
		return
	}
	version := current
	if id == 5 {
		version = updater.Installed().Previous
	}
	if busy || !version.Valid(updater.Home) {
		return
	}
	args := []string{"-windowed", "-ResX=1280", "-ResY=800"}
	if id == 2 {
		args = append([]string{"/Engine/Maps/Entry?listen", "-port=7777"}, args...)
	}
	if id == 3 {
		var buf [64]uint16
		ui("GetWindowTextW", edit, uintptr(unsafe.Pointer(&buf[0])), 64)
		addr := net.ParseIP(strings.TrimSpace(syscall.UTF16ToString(buf[:]))).To4()
		if addr == nil || (!addr.IsPrivate() && !addr.IsLoopback() && !addr.IsLinkLocalUnicast()) {
			box("Enter the LAN host's local IPv4 address, for example 192.168.1.25.")
			return
		}
		args = append([]string{addr.String() + ":7777"}, args...)
	}
	path := version.Path(updater.Home)
	cmd := exec.Command(path, args...)
	cmd.Dir = filepath.Dir(path)
	if e := cmd.Start(); e != nil {
		box(e.Error())
		return
	}
	ui("DestroyWindow", window)
}
func proc(h, m, w, l uintptr) uintptr {
	switch m {
	case 0x10:
		ui("DestroyWindow", h)
		return 0
	case 2:
		ui("PostQuitMessage", 0)
		return 0
	case 0x111:
		id := int(w & 65535)
		if id > 0 && id <= 5 && w>>16 == 0 {
			start(id)
		}
		return 0
	case 0x201:
		x, y := w32(l), w32(l>>16)
		if lastErr != nil && x >= 34 && x < 605 && y >= 169 && y <= 236 {
			start(6)
		}
		return 0
	case 0x2b:
		// WM_DRAWITEM supplies a DRAWITEMSTRUCT owned by Windows for this call.
		var d drawItem
		call(kernel, "RtlMoveMemory", uintptr(unsafe.Pointer(&d)), l, unsafe.Sizeof(d))
		drawButton(&d)
		return 1
	case 0x8001:
		handle()
		return 0
	case 15:
		var ps paint
		dc := ui("BeginPaint", h, uintptr(unsafe.Pointer(&ps)))
		mem := g("CreateCompatibleDC", dc)
		bm := g("CreateCompatibleBitmap", dc, 760, 462)
		old := g("SelectObject", mem, bm)
		scene(mem)
		g("BitBlt", dc, 0, 0, 760, 462, mem, 0, 0, 0xcc0020)
		g("SelectObject", mem, old)
		g("DeleteObject", bm)
		g("DeleteDC", mem)
		ui("EndPaint", h, uintptr(unsafe.Pointer(&ps)))
		return 0
	}
	return ui("DefWindowProcW", h, m, w, l)
}
func w32(n uintptr) int32 { return int32(int16(n)) }
func child(name, label string, style, id, x, y, width, height uintptr) uintptr {
	n, t := str(name), str(label)
	h := ui("CreateWindowExW", 0, uintptr(unsafe.Pointer(n)), uintptr(unsafe.Pointer(t)), style|0x50010000, x, y, width, height, window, id, instance, 0)
	runtime.KeepAlive(n)
	runtime.KeepAlive(t)
	return h
}
func main() {
	runtime.LockOSThread()
	var ips []string
	addrs, _ := net.InterfaceAddrs()
	for _, a := range addrs {
		ip, _, e := net.ParseCIDR(a.String())
		if e == nil && ip.To4() != nil && ip.IsPrivate() {
			ips = append(ips, ip.String())
		}
	}
	if len(ips) > 0 {
		lanText = "Hosting? Your local addresses: " + strings.Join(ips, "   /   ")
	}
	key := str("Local\\EverybodyIsAKingUpdaterV1")
	mutex, _, err := kernel.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(key)))
	runtime.KeepAlive(key)
	if mutex == 0 || err == syscall.Errno(183) {
		box("The launcher is already running or unavailable.")
		return
	}
	defer syscall.CloseHandle(syscall.Handle(mutex))
	home, e := os.UserCacheDir()
	if e != nil {
		box(e.Error())
		return
	}
	updater = greenlands.Updater{Home: filepath.Join(home, "EverybodyIsAKingLauncher"), Client: &http.Client{CheckRedirect: func(req *http.Request, chain []*http.Request) error {
		if req.URL.Scheme != "https" || len(chain) > 6 {
			return fmt.Errorf("Unexpected download redirect")
		}
		return nil
	}}, Notify: func(s string, p int) { emit(event{status: s, pct: p}) }}
	instance = call(kernel, "GetModuleHandleW", 0)
	wc := class{Callback: syscall.NewCallback(proc), Instance: instance, Cursor: ui("LoadCursorW", 0, 32512), Name: str("GreenlandsWindow")}
	if ui("RegisterClassW", uintptr(unsafe.Pointer(&wc))) == 0 {
		box("Could not create launcher window.")
		return
	}
	bounds := rect{0, 0, 760, 462}
	const style = 0x02ca0000
	ui("AdjustWindowRect", uintptr(unsafe.Pointer(&bounds)), style, 0)
	title := str("Everybody Is a King   /   The Greenlands")
	window = ui("CreateWindowExW", 0, uintptr(unsafe.Pointer(wc.Name)), uintptr(unsafe.Pointer(title)), style, 0x80000000, 0x80000000, uintptr(bounds.R-bounds.L), uintptr(bounds.B-bounds.T), 0, 0, instance, 0)
	runtime.KeepAlive(wc)
	runtime.KeepAlive(title)
	if window == 0 {
		box("Could not open launcher.")
		return
	}
	buttons[1] = child("BUTTON", "Play solo", 11, 1, 35, 295, 174, 50)
	buttons[2] = child("BUTTON", "Host LAN", 11, 2, 221, 295, 164, 50)
	edit = child("EDIT", "", 0x800080, 10, 409, 299, 173, 42)
	ui("SendMessageW", edit, 0x30, font(19), 1)
	ui("SendMessageW", edit, 0xc5, 15, 0)
	buttons[3] = child("BUTTON", "Join LAN", 11, 3, 592, 295, 133, 50)
	buttons[4] = child("BUTTON", "Check again", 11, 4, 600, 177, 125, 37)
	buttons[5] = child("BUTTON", "Previous build", 11, 5, 564, 408, 161, 38)
	busy = false
	check()
	ui("ShowWindow", window, 5)
	ui("UpdateWindow", window)
	var msg message
	for int32(ui("GetMessageW", uintptr(unsafe.Pointer(&msg)), 0, 0, 0)) > 0 {
		if ui("IsDialogMessageW", window, uintptr(unsafe.Pointer(&msg))) == 0 {
			ui("TranslateMessage", uintptr(unsafe.Pointer(&msg)))
			ui("DispatchMessageW", uintptr(unsafe.Pointer(&msg)))
		}
	}
}

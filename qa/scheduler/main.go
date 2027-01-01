package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

type request struct {
	Op     string `json:"op"`
	PID    int    `json:"pid"`
	Kind   string `json:"kind"`
	Tree   string `json:"tree"`
	Label  string `json:"label"`
	WaitMs int64  `json:"waitMs"`
}

type event struct {
	Event string `json:"event"`
	ID    int64  `json:"id,omitempty"`
	Text  string `json:"text,omitempty"`
	Error string `json:"error,omitempty"`
}

type job struct {
	id      int64
	pid     int
	kind    string
	tree    string
	label   string
	since   time.Time
	running bool
	conn    net.Conn
	enc     *json.Encoder
	lastIDs string
	nextLog time.Time
	waitEnd time.Time
}

type daemonMsg struct {
	kind string // "acquire", "release", "status", "tick", "shutdown"
	job  *job
	id   int64
	resp chan string
}

var (
	singleKinds    = map[string]bool{"exclusive": true, "measured": true, "guard": true}
	exclusiveKinds = map[string]bool{"exclusive": true, "measured": true}
	cpuKinds       = map[string]bool{"cpu": true, "build": true, "standalone": true, "exclusive": true, "measured": true}
	chromeKinds    = map[string]bool{"browser": true, "exclusive": true, "scenario": true, "measured": true, "guard": true}
)

func describe(j *job, now time.Time) string {
	state := "waiting"
	if j.running {
		state = "running"
	}
	secs := int64(now.Sub(j.since).Seconds())
	if secs < 0 {
		secs = 0
	}
	return fmt.Sprintf("%s PID %d %s %s %s %ds", state, j.pid, j.kind, j.tree, j.label, secs)
}

func blockers(j *job, jobs []*job, browserLimit, domLimit, cpuLimit, quickLimit int) []*job {
	var conflicts []*job
	seen := make(map[int64]bool)
	add := func(r *job) {
		if !seen[r.id] {
			seen[r.id] = true
			conflicts = append(conflicts, r)
		}
	}

	var others []*job
	for _, r := range jobs {
		if r.id != j.id && (r.running || r.id < j.id) {
			others = append(others, r)
		}
	}

	if j.kind == "quick" {
		var quicks []*job
		for _, r := range others {
			if r.kind == "quick" {
				quicks = append(quicks, r)
			}
		}
		if len(quicks) >= quickLimit {
			for _, r := range quicks {
				add(r)
			}
		}
	}

	if j.kind == "dom" {
		var doms []*job
		for _, r := range others {
			if r.kind == "dom" {
				doms = append(doms, r)
			}
			if exclusiveKinds[r.kind] {
				add(r)
			}
		}
		if len(doms) >= domLimit {
			for _, r := range doms {
				add(r)
			}
		}
	}

	if exclusiveKinds[j.kind] {
		for _, r := range others {
			if r.kind == "dom" {
				add(r)
			}
		}
	}

	if j.kind == "tree" {
		for _, r := range others {
			if r.kind == "tree" && r.tree == j.tree {
				add(r)
			}
		}
	}

	if cpuKinds[j.kind] {
		var cpus []*job
		hasSingle := false
		for _, r := range others {
			if cpuKinds[r.kind] {
				cpus = append(cpus, r)
				if singleKinds[r.kind] {
					hasSingle = true
				}
			}
		}
		if (singleKinds[j.kind] && len(cpus) > 0) || len(cpus) >= cpuLimit || hasSingle {
			for _, r := range cpus {
				add(r)
			}
		}
	}

	if chromeKinds[j.kind] {
		var browsers []*job
		hasSingle := false
		for _, r := range others {
			if chromeKinds[r.kind] {
				browsers = append(browsers, r)
				if singleKinds[r.kind] {
					hasSingle = true
				}
			}
		}
		if (singleKinds[j.kind] && len(browsers) > 0) || len(browsers) >= browserLimit || hasSingle {
			for _, r := range browsers {
				add(r)
			}
		}
	}

	return conflicts
}

func main() {
	sockPath := flag.String("sock", "", "unix socket path")
	browserLimit := flag.Int("browser-limit", 1, "max concurrent browser jobs")
	domLimit := flag.Int("dom-limit", 3, "max concurrent lightweight dom jobs")
	cpuLimit := flag.Int("cpu-limit", 1, "max concurrent cpu/build jobs (passed by schedule.mjs)")
	quickLimit := flag.Int("quick-limit", 2, "max concurrent quick jobs")
	idleMs := flag.Int64("idle-ms", 30000, "exit after idle ms")
	flag.Parse()

	if *sockPath == "" {
		fmt.Fprintln(os.Stderr, "missing -sock")
		os.Exit(2)
	}
	if err := os.MkdirAll(filepath.Dir(*sockPath), 0o755); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	// If another daemon is already listening, exit quietly.
	if c, err := net.DialTimeout("unix", *sockPath, 150*time.Millisecond); err == nil {
		_ = c.Close()
		os.Exit(0)
	}
	_ = os.Remove(*sockPath)

	ln, err := net.Listen("unix", *sockPath)
	if err != nil {
		// Lost race with another daemon starting simultaneously.
		if c, derr := net.DialTimeout("unix", *sockPath, 150*time.Millisecond); derr == nil {
			_ = c.Close()
			os.Exit(0)
		}
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	waitFlag := *sockPath + ".wait"
	defer func() {
		_ = ln.Close()
		_ = os.Remove(*sockPath)
		_ = os.Remove(waitFlag)
	}()

	msgs := make(chan daemonMsg, 256)
	sigCh := make(chan os.Signal, 2)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		<-sigCh
		msgs <- daemonMsg{kind: "shutdown"}
	}()

	// Periodic tick only for timeout expiry and 30s status reminders;
	// admission wakeup itself is immediate on release.
	ticker := time.NewTicker(100 * time.Millisecond)
	defer ticker.Stop()
	go func() {
		for range ticker.C {
			msgs <- daemonMsg{kind: "tick"}
		}
	}()

	// Accept loop.
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				if errors.Is(err, net.ErrClosed) {
					return
				}
				continue
			}
			go handleConn(conn, msgs)
		}
	}()

	// Single-goroutine actor loop: zero locks, deterministic FIFO admission.
	var (
		nextID     int64
		jobs       []*job
		lastBusy   = time.Now()
		idleDur    = time.Duration(*idleMs) * time.Millisecond
		chromeWait = false
	)

	syncWaitFlag := func() {
		waiting := false
		for _, j := range jobs {
			if !j.running && chromeKinds[j.kind] {
				waiting = true
				break
			}
		}
		if waiting == chromeWait {
			return
		}
		chromeWait = waiting
		if waiting {
			_ = os.WriteFile(waitFlag, []byte("1"), 0o644)
		} else {
			_ = os.Remove(waitFlag)
		}
	}

	schedule := func(now time.Time) {
		var kept []*job
		for _, j := range jobs {
			if j.running {
				kept = append(kept, j)
				continue
			}
			bl := blockers(j, jobs, *browserLimit, *domLimit, *cpuLimit, *quickLimit)
			if len(bl) == 0 {
				j.running = true
				j.since = now
				_ = j.enc.Encode(event{Event: "granted", ID: j.id})
				kept = append(kept, j)
				continue
			}
			if !now.Before(j.waitEnd) {
				_ = j.enc.Encode(event{
					Event: "timeout",
					Error: fmt.Sprintf("QA busy, %s did not start. Check pnpm qa:status and retry.", j.label),
				})
				_ = j.conn.Close()
				continue
			}
			ids := make([]string, len(bl))
			for i, b := range bl {
				ids[i] = fmt.Sprintf("%d", b.id)
			}
			idStr := strings.Join(ids, ",")
			if idStr != j.lastIDs || !now.Before(j.nextLog) {
				parts := make([]string, len(bl))
				for i, b := range bl {
					parts[i] = describe(b, now)
				}
				_ = j.enc.Encode(event{Event: "waiting", Text: "qa: waiting for " + strings.Join(parts, ", ")})
				j.lastIDs = idStr
				j.nextLog = now.Add(30 * time.Second)
			}
			kept = append(kept, j)
		}
		jobs = kept
		syncWaitFlag()
	}

	for msg := range msgs {
		now := time.Now()
		switch msg.kind {
		case "acquire":
			nextID++
			j := msg.job
			j.id = nextID
			j.since = now
			jobs = append(jobs, j)
			lastBusy = now
			schedule(now)
		case "release":
			var kept []*job
			for _, j := range jobs {
				if j.id != msg.id {
					kept = append(kept, j)
				}
			}
			jobs = kept
			if len(jobs) == 0 {
				lastBusy = now
			}
			schedule(now)
		case "status":
			lines := make([]string, len(jobs))
			for i, j := range jobs {
				lines[i] = describe(j, now)
			}
			msg.resp <- strings.Join(lines, "\n")
		case "tick":
			if len(jobs) > 0 {
				lastBusy = now
				schedule(now)
			} else if now.Sub(lastBusy) >= idleDur {
				return
			}
		case "shutdown":
			return
		}
	}
}

func handleConn(conn net.Conn, msgs chan<- daemonMsg) {
	sc := bufio.NewScanner(conn)
	if !sc.Scan() {
		_ = conn.Close()
		return
	}
	var req request
	if err := json.Unmarshal(sc.Bytes(), &req); err != nil {
		_ = conn.Close()
		return
	}
	enc := json.NewEncoder(conn)

	switch req.Op {
	case "status":
		resp := make(chan string, 1)
		msgs <- daemonMsg{kind: "status", resp: resp}
		text := <-resp
		_ = enc.Encode(event{Event: "status", Text: text})
		_ = conn.Close()
	case "acquire":
		j := &job{
			pid:     req.PID,
			kind:    req.Kind,
			tree:    req.Tree,
			label:   req.Label,
			conn:    conn,
			enc:     enc,
			waitEnd: time.Now().Add(time.Duration(req.WaitMs) * time.Millisecond),
		}
		msgs <- daemonMsg{kind: "acquire", job: j}
		// Hold connection open until client releases or dies (kernel EOF).
		buf := make([]byte, 16)
		for {
			if _, err := conn.Read(buf); err != nil {
				break
			}
		}
		msgs <- daemonMsg{kind: "release", id: j.id}
		_ = conn.Close()
	default:
		_ = conn.Close()
	}
}

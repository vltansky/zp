package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
)

type dep struct {
	Path     string `json:"path"`
	External bool   `json:"external,omitempty"`
}

type inputEntry struct {
	Imports []dep `json:"imports"`
}

var assetExt = map[string]bool{
	".png": true, ".jpg": true, ".jpeg": true, ".webp": true,
	".svg": true, ".glb": true, ".hdr": true, ".mp3": true,
	".woff2": true, ".css": true,
}

func resolveImport(fromFile, spec string, known map[string]bool, statCache *sync.Map) (string, bool) {
	if !strings.HasPrefix(spec, ".") {
		return "", false
	}
	if idx := strings.IndexByte(spec, '?'); idx >= 0 {
		if strings.Contains(spec[idx:], "worker") {
			return "", false
		}
		spec = spec[:idx]
	}
	if assetExt[strings.ToLower(filepath.Ext(spec))] {
		return "", false
	}
	target := filepath.ToSlash(filepath.Clean(filepath.Join(filepath.Dir(fromFile), spec)))
	exists := func(p string) bool {
		if known[p] {
			return true
		}
		if strings.HasPrefix(p, "src/") || strings.HasPrefix(p, "qa/") {
			return false
		}
		if v, ok := statCache.Load(p); ok {
			return v.(bool)
		}
		info, err := os.Stat(p)
		ok := err == nil && !info.IsDir()
		statCache.Store(p, ok)
		return ok
	}
	if exists(target) {
		return target, true
	}
	for _, ext := range []string{".ts", ".mjs", ".js", ".json", "/index.ts", "/index.mjs", "/index.js"} {
		cand := target + ext
		if exists(cand) {
			return cand, true
		}
	}
	return "", false
}

// Fast zero-regex scanner for static/dynamic relative specifiers:
// looks for `from '...'`, `import '...'`, and `import('...')`.
func scanFile(path string, known map[string]bool, statCache *sync.Map) []dep {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	seen := make(map[string]bool, 16)
	out := make([]dep, 0)
	add := func(spec string) {
		if resolved, ok := resolveImport(path, spec, known, statCache); ok && !seen[resolved] {
			seen[resolved] = true
			out = append(out, dep{Path: resolved})
		}
	}

	readQuoted := func(pos int) (string, int) {
		for pos < len(data) && (data[pos] == ' ' || data[pos] == '\t' || data[pos] == '\r' || data[pos] == '\n') {
			pos++
		}
		if pos >= len(data) {
			return "", pos
		}
		q := data[pos]
		if q != '\'' && q != '"' {
			return "", pos
		}
		start := pos + 1
		end := bytes.IndexByte(data[start:], q)
		if end < 0 {
			return "", len(data)
		}
		return string(data[start : start+end]), start + end + 1
	}

	isIdent := func(b byte) bool {
		return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || (b >= '0' && b <= '9') || b == '_' || b == '$'
	}

	n := len(data)
	for i := 0; i < n; i++ {
		b := data[i]
		// Skip line comments and block comments so commented-out imports do not pollute the graph.
		if b == '/' && i+1 < n {
			if data[i+1] == '/' {
				nl := bytes.IndexByte(data[i+2:], '\n')
				if nl < 0 {
					break
				}
				i += 2 + nl
				continue
			}
			if data[i+1] == '*' {
				end := bytes.Index(data[i+2:], []byte("*/"))
				if end < 0 {
					break
				}
				i += 2 + end + 1
				continue
			}
		}
		// Skip `import type ...` / `export type ...` statements (type-only edges).
		if (b == 'i' && i+11 < n && string(data[i:i+6]) == "import" && (i == 0 || !isIdent(data[i-1])) && !isIdent(data[i+6])) ||
			(b == 'e' && i+11 < n && string(data[i:i+6]) == "export" && (i == 0 || !isIdent(data[i-1])) && !isIdent(data[i+6])) {
			j := i + 6
			for j < n && (data[j] == ' ' || data[j] == '\t') {
				j++
			}
			if j+4 < n && string(data[j:j+4]) == "type" && !isIdent(data[j+4]) {
				nl := bytes.IndexByte(data[j+4:], '\n')
				if nl < 0 {
					break
				}
				i = j + 4 + nl
				continue
			}
		}
		if b == 'f' && i+4 < n && data[i+1] == 'r' && data[i+2] == 'o' && data[i+3] == 'm' {
			if (i == 0 || !isIdent(data[i-1])) && !isIdent(data[i+4]) {
				if spec, next := readQuoted(i + 4); spec != "" {
					add(spec)
					i = next - 1
				}
			}
		} else if b == 'i' && i+6 < n && data[i+1] == 'm' && data[i+2] == 'p' && data[i+3] == 'o' && data[i+4] == 'r' && data[i+5] == 't' {
			if i == 0 || !isIdent(data[i-1]) {
				j := i + 6
				for j < n && (data[j] == ' ' || data[j] == '\t') {
					j++
				}
				if j < n && data[j] == '(' {
					if spec, next := readQuoted(j + 1); spec != "" {
						add(spec)
						i = next - 1
					}
				} else if j < n && (data[j] == '\'' || data[j] == '"') {
					if spec, next := readQuoted(j); spec != "" {
						add(spec)
						i = next - 1
					}
				}
			}
		}
	}
	return out
}

func main() {
	var initial []string
	known := make(map[string]bool, 4096)
	_ = filepath.WalkDir("src", func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		p = filepath.ToSlash(p)
		known[p] = true
		if strings.HasSuffix(p, ".ts") && !strings.HasSuffix(p, ".d.ts") {
			initial = append(initial, p)
		}
		return nil
	})
	_ = filepath.WalkDir("qa", func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		p = filepath.ToSlash(p)
		known[p] = true
		if !strings.Contains(p[3:], "/") && (strings.HasSuffix(p, ".ts") || strings.HasSuffix(p, ".mjs") || strings.HasSuffix(p, ".js")) {
			initial = append(initial, p)
		}
		return nil
	})
	for _, arg := range os.Args[1:] {
		p := filepath.ToSlash(arg)
		known[p] = true
		initial = append(initial, p)
	}

	var (
		mu        sync.Mutex
		statCache sync.Map
		visited   = make(map[string]bool, len(initial)*2)
		inputs    = make(map[string]inputEntry, len(initial)*2)
		queue     []string
	)
	for _, f := range initial {
		if !visited[f] {
			visited[f] = true
			queue = append(queue, f)
		}
	}

	workers := runtime.NumCPU()
	for len(queue) > 0 {
		batch := queue
		queue = nil
		jobs := make(chan string, len(batch))
		for _, f := range batch {
			jobs <- f
		}
		close(jobs)

		var wg sync.WaitGroup
		n := workers
		if len(batch) < n {
			n = len(batch)
		}
		for range n {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for f := range jobs {
					deps := scanFile(f, known, &statCache)
					mu.Lock()
					inputs[f] = inputEntry{Imports: deps}
					for _, d := range deps {
						if !visited[d.Path] && !strings.HasSuffix(d.Path, ".json") {
							visited[d.Path] = true
							queue = append(queue, d.Path)
						}
					}
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
	}

	keys := make([]string, 0, len(inputs))
	for k := range inputs {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	_ = json.NewEncoder(os.Stdout).Encode(inputs)
}

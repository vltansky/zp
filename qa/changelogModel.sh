#!/usr/bin/env bash
set -euo pipefail
# Run inference on the read-only Actions runner. Pin both artifacts before executing or loading either.
dir=$(mktemp -d)
trap 'if [[ -n "${server:-}" ]]; then kill "$server" || true; fi' EXIT
(
  cd "$dir"
  curl -fsSL --retry 3 -o engine.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b8500/llama-b8500-bin-ubuntu-x64.tar.gz
  echo "f143ec751cc9cb5b2276305dd7264d02d95cb8f825e1b914a18d8cc08f1a0039  engine.tar.gz" | sha256sum -c -
  tar -xzf engine.tar.gz --strip-components=1
  curl -fsSL --retry 3 -o model.gguf https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf
  echo "7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5  model.gguf" | sha256sum -c -
)
LD_LIBRARY_PATH="$dir" "$dir/llama-server" -m "$dir/model.gguf" -c 4096 -np 1 --host 127.0.0.1 --port 8185 >"$dir/server.log" 2>&1 &
server=$!
curl -fsS --retry 12 --retry-connrefused --retry-delay 3 http://127.0.0.1:8185/health || { tail -20 "$dir/server.log"; exit 1; }
node qa/changelogGenerate.mjs

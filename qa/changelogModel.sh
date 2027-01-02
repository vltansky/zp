#!/usr/bin/env bash
set -euo pipefail
# bash qa/changelogModel.sh [script that asks the model] [context size in tokens]
script=${1:-qa/changelogGenerate.mjs}
context=${2:-4096}
# Run inference on the read-only Actions runner. Pin both artifacts before executing or loading either.
dir=$(mktemp -d)
trap 'if [[ -n "${server:-}" ]]; then kill "$server" || true; fi' EXIT
(
  cd "$dir"
  curl -fsSL --retry 3 -o engine.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b13435/llama-b13435-bin-ubuntu-x64.tar.gz
  echo "019514439e3397a7c83686c3529132bfe75787e6fd9893214a1416b84763f045  engine.tar.gz" | sha256sum -c -
  tar -xzf engine.tar.gz --strip-components=1
  curl -fsSL --retry 3 -o model.gguf https://huggingface.co/unsloth/gemma-4-12b-it-GGUF/resolve/fc034cfff751157913579611efad8462ac1be606/gemma-4-12b-it-Q4_K_M.gguf
  echo "0a270ec9fe6b34f4a0d33992b6135117b484ebc4766ab76b51d4ae8c457e4c42  model.gguf" | sha256sum -c -
)
LD_LIBRARY_PATH="$dir" "$dir/llama-server" -m "$dir/model.gguf" -c "$context" -np 1 --host 127.0.0.1 --port 8185 >"$dir/server.log" 2>&1 &
server=$!
curl -fsS --retry 12 --retry-connrefused --retry-delay 3 http://127.0.0.1:8185/health || { tail -20 "$dir/server.log"; exit 1; }
node "$script"

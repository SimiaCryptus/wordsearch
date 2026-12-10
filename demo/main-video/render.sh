#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$DIR/../../../.." && pwd)"
HF_CLI="$REPO_ROOT/.agents/skills/hyperframes/scripts/plugin-cli.mjs"

run_hf() {
  if [[ -n "${HF_BIN:-}" ]]; then
    "$HF_BIN" "$@"
  else
    node "$HF_CLI" "$@"
  fi
}

cd "$DIR"
node build-composition.mjs
run_hf check --json
OUT_PATH="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("trailer.config.json","utf8")).outputPath || "../demo.mp4")')"
run_hf render --output "$OUT_PATH"
echo "[main-video] Rendered $OUT_PATH"

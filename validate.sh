#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

for arg in "$@"; do
  case "$arg" in
    --no-recurse) ;;
    -h|--help) echo "Usage: ./validate.sh [--no-recurse]"; exit 0 ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

npm run build
npm run lint
npm run format:check
npm run check:audio
npm run test:coverage

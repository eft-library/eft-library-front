#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Linux ]]; then
  echo "malloc_info requires Linux and glibc." >&2
  exit 1
fi

headers="${NODE_INCLUDE_DIR:-$(dirname "$(node -p 'process.execPath')")/../include/node}"
if [[ ! -f "$headers/node_api.h" ]]; then
  echo "Node headers not found. Set NODE_INCLUDE_DIR to the directory containing node_api.h." >&2
  exit 1
fi

mkdir -p build
output=$(mktemp build/malloc-info.XXXXXX)
trap 'rm -f "$output"' EXIT
cc -std=c11 -O2 -fPIC -shared -I"$headers" script/malloc-info.c -o "$output"
mv "$output" build/malloc-info.node

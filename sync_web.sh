#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$ROOT_DIR/web"

TARGETS=(
  "$ROOT_DIR/android/app/src/main/assets/web"
  "$ROOT_DIR/desktop-electron/web"
  "$ROOT_DIR/desktop-tauri/web"
)

for TARGET in "${TARGETS[@]}"; do
  rm -rf "$TARGET"
  mkdir -p "$TARGET"
  cp -r "$SRC/"* "$TARGET/"
  echo "Synced -> $TARGET"
done

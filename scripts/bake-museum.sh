#!/bin/sh
# Bakes the museum's light into public/light/*.webp. Run after moving anything in the hall (lib/centre/world.js) or
# changing its lamps. Needs Blender, and python3 with numpy and Pillow. usage: scripts/bake-museum.sh [samples]
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node --no-warnings scripts/bake-museum.mjs "$tmp/scene.json"
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b -P scripts/bake-museum.py -- "$tmp/scene.json" "$tmp" "${1:-1024}" | grep BAKED
mkdir -p public/light
python3 scripts/encode-light.py "$tmp" public/light floor walls fixtures vault
ls -la public/light

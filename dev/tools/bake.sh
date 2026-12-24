#!/bin/sh
# Rebuild the baked lighting after any change to map.js or faces.js. Usage: tools/bake.sh [2 for final quality]
set -e; cd "$(dirname "$0")/.."; mkdir -p /tmp/bake; g++ -O3 -mavx2 -mfma -ffast-math -pthread tools/bake.cpp -o /tmp/bake/bake
node tools/dump.js | /tmp/bake/bake /tmp/bake "${1:-1}"; python3 tools/encode.py

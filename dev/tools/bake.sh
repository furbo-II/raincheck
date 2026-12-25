#!/bin/sh
# Rebuild the baked lighting after any change to a map or faces.js. Usage: [MAP=1] tools/bake.sh [2 for final quality]
set -e; cd "$(dirname "$0")/.."; o=/tmp/bake${MAP:-0}; mkdir -p $o; g++ -std=c++20 -O3 -mavx2 -mfma -ffast-math -pthread tools/bake.cpp -o $o/bake
node tools/dump.js | $o/bake $o "${1:-1}"; python3 tools/encode.py

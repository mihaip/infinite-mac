#!/bin/bash
set -euo pipefail

# Invoked inside macemu_emsdk by build-pict-decoder.sh.
cd /pict/wasm
export CARGO_TARGET_DIR=/tmp/pict-target

# We don't have Clippy set up in CI, for now just check it every time we build.
cargo clippy \
    --locked \
    --release \
    --target wasm32-unknown-unknown \
    --no-deps \
    -- \
    -D warnings

cargo build --locked --release --target wasm32-unknown-unknown
wasm-bindgen \
    --target web \
    --omit-default-module-path \
    --out-dir /pict/generated \
    --out-name pict \
    "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/pict_decoder.wasm"

# Have slightly nicer file names.
mv /pict/generated/pict_bg.wasm /pict/generated/pict.wasm
mv /pict/generated/pict_bg.wasm.d.ts /pict/generated/pict.wasm.d.ts

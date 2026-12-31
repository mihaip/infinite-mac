# 68K disassembly

The resource drawer preloads a standalone Wasm build of Snow’s 68K
disassembler. [ResourceCodePreview](../app/resources/ResourceCodePreview.tsx)
calls [`disassemble68k`](disasm.ts) to preview `CODE` and related resources
with Macintosh trap names, without starting an emulator.

## Indexed disassembly

68K instructions vary in length, so the preview can’t jump directly from a
row number to a byte offset. Snow scans each segment once to count rows,
index page boundaries and group branch references by target. It also records
the row index of each distinct target. The preview uses this index to place
labels and jump between labels and their references. It decodes the first
page immediately and caches subsequent pages as they come into view.

For drivers and desk accessories (`DRVR`), the header supplies named entry
points. Snow treats those positions as instruction boundaries so inline data
can’t hide the start of a routine. The preview and download preserve all
names when routines share an entry point.

## Building

Snow’s `frontend_im` builds the emulator and disassembler as separate
Emscripten binaries. Follow the [Snow build instructions](../../README.md#snow)
and run `npm run import-emulator snow` to refresh both. The generated JS
and Wasm are checked in, so normal web builds don’t require Rust or Docker.

## Possible PowerPC support

The same binary could include [powerpc-rs](https://github.com/encounter/powerpc-rs)
for PowerPC disassembly. We haven’t tested it with Emscripten.

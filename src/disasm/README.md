# 68K disassembly

The resource drawer preloads a standalone Wasm build of Snow’s 68K
disassembler. [ResourceCodePreview](../app/resources/ResourceCodePreview.tsx)
calls [`disassemble68k`](disasm.ts) to preview `CODE` and related resources
with Macintosh trap names, without starting an emulator.

## Indexed disassembly

68K instructions vary in length, so the preview can’t jump directly from a
row number to a byte offset. For large resources, Snow scans the code once
to count rows and index page boundaries. This gives the scrollbar
its full range immediately. The preview decodes and caches pages as they
come into view. Small resources are decoded in full.

## Building

Snow’s `frontend_im` builds the emulator and disassembler as separate
Emscripten binaries. Follow the [Snow build instructions](../../README.md#snow)
and run `npm run import-emulator snow` to refresh both. The generated JS
and Wasm are checked in, so normal web builds don’t require Rust or Docker.

## Possible PowerPC support

The same binary could include [powerpc-rs](https://github.com/encounter/powerpc-rs)
for PowerPC disassembly. We haven’t tested it with Emscripten.

# 68K disassembly

`disassemble68k(data, offset, signal?)` accepts a `Uint8Array` of machine code
and the address of its first byte. It returns an array of
[disassembly rows](disasm.ts) once Wasm is ready, or a promise for those rows
while loading. For example, pass the bytes after a near `CODE` segment's
four-byte header and an offset of 4 to keep addresses aligned with the
resource's hex view.

The resource drawer calls `initializeDisassembler()` when opened. Direct calls
to `disassemble68k` share the same initialization and start it on demand.
An optional `AbortSignal` lets a closed preview skip its pending decode
without interrupting shared initialization or a decode already in progress.
Decoding runs on the calling thread and needs no running emulator.

Snow supplies the instruction text and computes PC-relative destinations.
The wrapper exposes numeric targets for integer branches and direct PC-relative
jumps and calls. Known A-line words also get a `trap` with the first matching
`name` from Snow's debugger and a `kind` of `"toolbox"` or `"os"`.

This is a linear disassembly. Inline data can look like instructions. A failed
decode emits a `DC.W` row and resumes at the next word. A trailing byte gets
a `DC.B` row. Both data rows omit the opcode.

## Building

Follow the [Snow build instructions](../../README.md#snow). The
[`frontend_im` package](../../snow/frontend_im/Cargo.toml) builds the emulator
and the [disassembler](../../snow/frontend_im/src/disasm.rs) as separate
Emscripten binaries. `npm run import-emulator snow` imports both. The decoder
only needs the input bytes and origin. It returns JSON through a C string
that the TypeScript wrapper releases after reading. Snow is
[MIT licensed](../../snow/LICENSE).

The generated JS and Wasm in `generated/` are checked in. Use
[the Toolbox trap sample](http://localhost:3127/_resources?view=detail&sample=code-traps)
to try the preview locally.

## Follow-up proposal: indexed disassembly for large resources

[ResourceCodePreview](../app/resources/ResourceCodePreview.tsx) virtualizes
rendering but disassembles the entire segment before showing the first row.
A prototype in Chrome on an M2 Max took about 5 ms to index Photoshop 3.0.5
`CODE` 25 and decode the first 128 rows, compared with 177 ms for all 233,290
rows. Subsequent pages took about 0.1 ms each.

- Scan the segment once in the [Rust wrapper](../../snow/frontend_im/src/disasm.rs). Return the
  exact row count, a `Uint32Array` of byte offsets every 128 rows, and the
  first page. This gives the virtualizer an accurate scrollbar immediately.
- Cache fixed instruction lengths by 16-bit opcode during the scan. Let Snow
  decode any instruction whose length can depend on extension words, including
  indexed addressing and coprocessor instructions. Verify page boundaries and
  rows against full disassembly, including `STOP`, `DC.W`, and `DC.B`.
- Decode visible pages synchronously on demand and keep a small page cache.
  Pass the segment origin plus the page's byte offset to `disassemble68k` so
  branch targets and hex selections stay aligned. Keep full disassembly for
  small resources.
- Share [HexView's scroll scaling](../controls/HexView.tsx) so the last row
  stays reachable when the logical list height exceeds the browser's element
  height limit. Virtualizing the visible rows alone doesn't avoid that limit.

## Possible PowerPC support

For a future `disassemblePPC` entrypoint, consider
[powerpc-rs](https://github.com/encounter/powerpc-rs). Its dependency-free
[`powerpc` crate](https://docs.rs/powerpc/) exposes structured operands,
simplified mnemonics, and branch targets. It could share the `disasm` binary
and row format. We haven't tested it with Emscripten yet.

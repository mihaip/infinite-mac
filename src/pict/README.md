# PICT decoding

Standalone PICT rasterization using the published
[`oxideav-pict`](https://crates.io/crates/oxideav-pict) Rust crate, with
`wasm-bindgen` bindings. There is no dependency on resource events or React.

`decodePict(data)` accepts raw PICT resource bytes or a PICT file with a 512-byte
header and returns `{width, height, rgba}`. The RGBA pixels are owned by JavaScript
and remain valid across subsequent decodes. Decoding runs synchronously on the
calling thread once WASM is ready; before then, it returns a Promise.

`initializePict()` preloads WASM and shares one initialization Promise across
callers. The resource drawer calls it when opened; `decodePict` also initializes
on demand. Initialization failures reject the shared Promise, while decode
failures throw or reject according to whether initialization was already complete.

The crate renders both bitmap and vector drawing commands. Text uses its built-in
font rather than the original Macintosh fonts. QuickTime images requiring an
unavailable codec or matte produce an error instead of a partial preview.

## Building

With the existing `macemu_emsdk` Docker image installed (see the root README):

```
scripts/build-pict-decoder.sh
```

This builds `wasm/` for `wasm32-unknown-unknown` and updates the committed
JavaScript, TypeScript, and WASM bindings in `generated/`. Normal web builds do not
require Docker or Rust.

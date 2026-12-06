import init, {decode} from "@/pict/generated/pict.js";
import wasmUrl from "@/pict/generated/pict.wasm?url";

export type PictBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
};

/**
 * Preload the decoder, sharing initialization across all callers.
 */
export function initializePict(): Promise<void> {
    return (initialization ??= init({module_or_path: wasmUrl}).then(() => {
        initialized = true;
    }));
}

/**
 * Decode on the calling thread, waiting for WASM only when it is not ready yet.
 */
export function decodePict(data: Uint8Array): PictBitmap | Promise<PictBitmap> {
    return initialized
        ? decodeInitialized(data)
        : initializePict().then(() => decodeInitialized(data));
}

let initialization: Promise<void> | undefined;
let initialized = false;

function decodeInitialized(data: Uint8Array): PictBitmap {
    const image = decode(data);
    const {width, height} = image;
    // Consuming the image releases its Rust allocation; wasm-bindgen copies
    // the pixels into a JavaScript-owned buffer.
    const rgba = image.intoRgba();
    return {
        width,
        height,
        rgba: new Uint8ClampedArray(
            rgba.buffer,
            rgba.byteOffset,
            rgba.byteLength
        ),
    };
}

import {BinaryReader, struct, bytes} from "@/lib/binary";
import {
    decodeMonochromeBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {Point} from "@/emulator/common/toolbox/quickdraw";

export function decodeCursor({data}: {data: Uint8Array}): DecodedBitmap[] {
    const {imageAndMask, hotspot} = new BinaryReader(data).read(Cursor);
    const rgba = decodeMonochromeBitmap(
        CURSOR_SIZE,
        CURSOR_SIZE,
        imageAndMask,
        true
    );
    return [{width: CURSOR_SIZE, height: CURSOR_SIZE, rgba, hotspot}];
}

const CURSOR_SIZE = 16;
const CURSOR_BITMAP_BYTES = (CURSOR_SIZE * CURSOR_SIZE) / 8;
const Cursor = struct({
    imageAndMask: bytes(CURSOR_BITMAP_BYTES * 2),
    hotspot: Point,
});

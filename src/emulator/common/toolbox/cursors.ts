import {BinaryReader, struct, bytes} from "@/lib/binary";
import {
    decodeMonochromeBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {Point} from "@/emulator/common/toolbox/quickdraw";
import {
    type FieldReader,
    byteCount,
} from "@/emulator/common/toolbox/resource-fields";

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

/**
 * Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'CURS';
 * Interfaces/CIncludes/Quickdraw.h, Cursor.
 */
export function readCursorFields(reader: FieldReader): void {
    reader.read("Image bitmap", bytes(CURSOR_BITMAP_BYTES), byteCount);
    reader.read("Mask bitmap", bytes(CURSOR_BITMAP_BYTES), byteCount);
    reader.read("Hotspot", Point);
}

const CURSOR_SIZE = 16;
const CURSOR_BITMAP_BYTES = (CURSOR_SIZE * CURSOR_SIZE) / 8;

// MPW Interfaces/CIncludes/Quickdraw.h, Cursor (data, mask, and hotSpot).
const Cursor = struct({
    imageAndMask: bytes(CURSOR_BITMAP_BYTES * 2),
    hotspot: Point,
});

import {BinaryReader, struct, bytes, i16, u16} from "@/lib/binary";
import {
    decodeMonochromeBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {Point} from "@/emulator/common/toolbox/quickdraw";
import {
    type FieldReader,
    byteCount,
    reference,
} from "@/emulator/common/toolbox/resources/fields";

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

/** Source: Quickdraw.r (formerly Types.r), type 'acur'. */
export function readAnimatedCursorFields(reader: FieldReader): void {
    const count = reader.read("Frame count", u16);
    reader.read("Next frame", u16);
    const cursorReference = reference("CURS");
    for (let i = 1; i <= count; i++) {
        reader.group(`Frame ${i}`, () => {
            const id = reader.read("Cursor", i16, cursorReference);
            reader.read("Reserved", u16);
            return cursorReference(id);
        });
    }
}

const CURSOR_SIZE = 16;
const CURSOR_BITMAP_BYTES = (CURSOR_SIZE * CURSOR_SIZE) / 8;

// MPW Interfaces/CIncludes/Quickdraw.h, Cursor (data, mask, and hotSpot).
const Cursor = struct({
    imageAndMask: bytes(CURSOR_BITMAP_BYTES * 2),
    hotspot: Point,
});

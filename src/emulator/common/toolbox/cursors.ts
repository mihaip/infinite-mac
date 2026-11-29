import {
    decodeMonochromeBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmaps";

/**
 *
 */
export function decodeCursor({data}: {data: Uint8Array}): DecodedBitmap[] {
    const width = 16;
    const height = 16;
    const rgba = decodeMonochromeBitmap(width, height, data, true);
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const hotspot = {
        y: view.getInt16(64),
        x: view.getInt16(66),
    };
    return [{width, height, rgba, hotspot}];
}

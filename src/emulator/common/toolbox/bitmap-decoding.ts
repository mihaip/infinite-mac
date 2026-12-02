import {type BinaryValueOf} from "@/lib/binary";
import {type PixMap, bitmapRowBytes} from "@/emulator/common/toolbox/quickdraw";

export type DecodedBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
    hotspot?: {x: number; y: number};
};

export type BitmapMask = {data: Uint8Array; rowBytes: number};

export function decodeIndexedBitmap({
    width,
    height,
    depth,
    rowBytes,
    data,
    palette,
    mask,
}: {
    width: number;
    height: number;
    depth: 1 | 2 | 4 | 8;
    rowBytes: number;
    data: Uint8Array;
    palette: readonly number[];
    mask?: BitmapMask;
}): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const indexMask = (1 << depth) - 1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const bit = x * depth;
            const colorIndex =
                (data[y * rowBytes + (bit >> 3)] >> (8 - depth - (bit % 8))) &
                indexMask;
            // Some cicn resources (e.g. LaserWriter 8) omit the all-ones black
            // entry. resource_dasm also treats this index as implicit black.
            let rgb =
                palette[colorIndex] ??
                (colorIndex === indexMask ? 0 : undefined);
            if (rgb === undefined) {
                console.warn(`Missing color table entry ${colorIndex}`);
                rgb = 0;
            }
            const offset = (y * width + x) * 4;
            rgba[offset] = rgb >> 16;
            rgba[offset + 1] = (rgb >> 8) & 0xff;
            rgba[offset + 2] = rgb & 0xff;
            const visible = mask
                ? mask.data[y * mask.rowBytes + (x >> 3)] & (0x80 >> (x % 8))
                : true;
            rgba[offset + 3] = visible ? 255 : 0;
        }
    }
    return rgba;
}

export function decodeMonochromeBitmap(
    width: number,
    height: number,
    data: Uint8Array,
    inlineMask?: boolean
): Uint8ClampedArray {
    const rowBytes = Math.ceil(width / 8);
    return decodeIndexedBitmap({
        width,
        height,
        depth: 1,
        rowBytes,
        data,
        palette: MONOCHROME_PALETTE,
        mask: inlineMask
            ? {data: data.subarray(rowBytes * height), rowBytes}
            : undefined,
    });
}

/**
 * Decode unpacked indexed pixels using their own palette and optional mask.
 */
export function decodePixMap(
    map: BinaryValueOf<typeof PixMap>,
    data: Uint8Array,
    palette: readonly number[],
    mask?: BitmapMask
): DecodedBitmap {
    if (
        map.packType !== 0 ||
        map.pixelType !== 0 ||
        map.cmpCount !== 1 ||
        map.cmpSize !== map.pixelSize
    ) {
        throw new Error(
            `Unsupported PixMap format: packType=${map.packType}, pixelType=${map.pixelType}, components=${map.cmpCount}×${map.cmpSize}`
        );
    }
    const depth = map.pixelSize;
    if (depth !== 1 && depth !== 2 && depth !== 4 && depth !== 8) {
        throw new Error(`Unsupported PixMap depth: ${depth}`);
    }
    const width = map.bounds.right - map.bounds.left;
    const height = map.bounds.bottom - map.bounds.top;
    const rgba = decodeIndexedBitmap({
        width,
        height,
        depth,
        rowBytes: bitmapRowBytes(map),
        data,
        palette,
        mask,
    });
    return {width, height, rgba};
}

const MONOCHROME_PALETTE = [0xffffff, 0];

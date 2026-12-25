import {
    type BinaryReader,
    struct,
    i16,
    u16,
    u32,
    type BinaryValueOf,
} from "@/lib/binary";

// Serialized QuickDraw layouts; pointer/handle slots are read as raw numbers.
// Sources: Apple's MPW Interfaces/CIncludes/Types.h (Point, Rect) and
// Quickdraw.h (BitMap, PixMap, RGBColor, ColorTable, ColorSpec).
export const Point = struct({y: i16, x: i16});
export const Rect = struct({top: i16, left: i16, bottom: i16, right: i16});
export const BitMap = struct({baseAddr: u32, rowBytes: u16, bounds: Rect});
export const PixMap = struct({
    baseAddr: u32,
    rowBytes: u16,
    bounds: Rect,
    pmVersion: i16,
    packType: i16,
    packSize: u32,
    hRes: u32,
    vRes: u32,
    pixelType: i16,
    pixelSize: i16,
    cmpCount: i16,
    cmpSize: i16,
    planeBytes: u32,
    pmTable: u32,
    pmReserved: u32,
});
export const RGBColor = struct({red: u16, green: u16, blue: u16});
export const ColorTableHeader = struct({
    ctSeed: u32,
    ctFlags: u16,
    ctSize: i16,
});
export const ColorSpec = struct({value: u16, rgb: RGBColor});

/**
 * Read the variable-length table; ctSize is the last index, not a count.
 */
export function readColorTable(reader: BinaryReader): number[] {
    const header = reader.read(ColorTableHeader);
    const colors: number[] = [];
    for (let index = 0; index <= header.ctSize; index++) {
        const {value, rgb} = reader.read(ColorSpec);
        const slot = header.ctFlags & DEVICE_COLOR_TABLE ? index : value;
        colors[slot] =
            ((rgb.red >>> 8) << 16) |
            ((rgb.green >>> 8) << 8) |
            (rgb.blue >>> 8);
    }
    return colors;
}

export function bitmapDataSize(bitmap: BinaryValueOf<typeof BitMap>): number {
    return bitmapRowBytes(bitmap) * (bitmap.bounds.bottom - bitmap.bounds.top);
}

export function bitmapRowBytes(bitmap: BinaryValueOf<typeof BitMap>): number {
    return bitmap.rowBytes & ROW_BYTES_MASK;
}

const DEVICE_COLOR_TABLE = 0x8000;
const ROW_BYTES_MASK = 0x3fff;

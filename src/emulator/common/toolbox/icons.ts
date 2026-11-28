/**
 * Decode monochrome icon resources, including masks and small-icon lists.
 * @see {@link https://developer.apple.com/library/archive/technotes/tn/tn1019.html | Small icon lists}
 * @see {@link https://developer.apple.com/library/archive/technotes/qd/qd_18.html | Icon families}
 */
export function decodeMonochromeIcons(
    type: string,
    data: Uint8Array
): IconBitmap[] {
    const {size, multiple, masked} = MONOCHROME_ICON_DEFS[type];
    const bitmapByteCount = (size * size) / 8;
    const iconCount = multiple ? data.byteLength / bitmapByteCount : 1;
    // Captured handles may have extra trailing data beyond the icon and mask.
    return Array.from({length: iconCount}, (_, index) => {
        const rgba = new Uint8ClampedArray(size * size * 4);
        const imageOffset = index * bitmapByteCount;
        for (let pixel = 0; pixel < size * size; pixel++) {
            const byte = Math.floor(pixel / 8);
            const bit = 0x80 >> (pixel % 8);
            const color = data[imageOffset + byte] & bit ? 0 : 255;
            const offset = pixel * 4;
            rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = color;
            rgba[offset + 3] =
                !masked || data[bitmapByteCount + byte] & bit ? 255 : 0;
        }
        return {width: size, height: size, rgba};
    });
}

type IconBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
};

export function isIconResource(type: string): boolean {
    return MONOCHROME_ICON_TYPES.includes(type) || OTHER_ICON_TYPES.has(type);
}

const MONOCHROME_ICON_DEFS: {
    [type: string]: {size: number; masked?: boolean; multiple?: boolean};
} = {
    "ICON": {
        size: 16,
    },
    "ics#": {
        size: 16,
        masked: true,
    },
    "ICN#": {
        size: 32,
        masked: true,
    },
    "SICN": {
        size: 16,
        multiple: true,
    },
};

export const MONOCHROME_ICON_TYPES = Object.keys(MONOCHROME_ICON_DEFS);

const OTHER_ICON_TYPES = new Set([
    "cicn",
    "icl4",
    "icl8",
    "ics4",
    "ics8",
    "icm#",
    "icm4",
    "icm8",
    "icns",
]);

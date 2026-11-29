export type DecodedBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
    hotspot?: {x: number; y: number};
};

export function decodeMonochromeBitmap(
    width: number,
    height: number,
    data: Uint8Array,
    inlineMask?: boolean
): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const bitmapByteCount = (width * height) / 8;

    for (let pixel = 0; pixel < width * height; pixel++) {
        const byte = Math.floor(pixel / 8);
        const bit = 0x80 >> (pixel % 8);
        const color = data[byte] & bit ? 0 : 255;
        const offset = pixel * 4;
        rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = color;
        rgba[offset + 3] =
            !inlineMask || data[bitmapByteCount + byte] & bit ? 255 : 0;
    }

    return rgba;
}

export function decodeColorBitmap(
    width: number,
    height: number,
    depth: 4 | 8,
    data: Uint8Array,
    maskData?: Uint8Array
): Uint8ClampedArray {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const palette = depth === 4 ? COLOR_PALETTE_16 : COLOR_PALETTE_256;
    for (let pixel = 0; pixel < width * height; pixel++) {
        const colorIndex =
            depth === 4
                ? (data[pixel >> 1] >> (pixel % 2 ? 0 : 4)) & 0xf
                : data[pixel];
        const rgb = palette[colorIndex];
        const offset = pixel * 4;
        rgba[offset] = rgb >> 16;
        rgba[offset + 1] = (rgb >> 8) & 0xff;
        rgba[offset + 2] = rgb & 0xff;
        rgba[offset + 3] = 255;
    }

    if (maskData) {
        const maskBitmapByteCount = (width * height) / 8;
        for (let pixel = 0; pixel < width * height; pixel++) {
            const byte = Math.floor(pixel / 8);
            const bit = 0x80 >> (pixel % 8);
            rgba[pixel * 4 + 3] =
                maskData[maskBitmapByteCount + byte] & bit ? 255 : 0;
        }
    }
    return rgba;
}

const COLOR_PALETTE_16 = [
    0xffffff, 0xfcf305, 0xff6402, 0xdd0806, 0xf20884, 0x4600a5, 0x0000d4,
    0x02abea, 0x1fb714, 0x006411, 0x562c05, 0x90713a, 0xc0c0c0, 0x808080,
    0x404040, 0x000000,
];

/**
 * The 256-color table is a 6³ cube (excluding black), then ten intermediate
 * shades each of R, G, B, and gray, followed by black.
 */
const COLOR_PALETTE_256 = Array.from({length: 256}, (_, index) => {
    if (index < 215) {
        const red = 255 - Math.floor(index / 36) * 51;
        const green = 255 - (Math.floor(index / 6) % 6) * 51;
        const blue = 255 - (index % 6) * 51;
        return red * 65536 + green * 256 + blue;
    }
    if (index === 255) return 0;
    const shades = [238, 221, 187, 170, 136, 119, 85, 68, 34, 17];
    const shade = shades[(index - 215) % 10];
    return shade * [65536, 256, 1, 65793][Math.floor((index - 215) / 10)];
});

/**
 * Decode standard (fixed size, system color palette) icon resources, including
 * masks and small-icon lists.
 *
 * See {@link https://developer.apple.com/library/archive/technotes/tn/tn1019.html}
 * and {@link https://developer.apple.com/library/archive/technotes/qd/qd_18.html}.
 */
export function decodeStandardIcons(event: {
    type: string;
    resourceId: number;
    data: Uint8Array;
    file?: {
        path?: string;
    };
}): IconBitmap[] {
    const {type, data} = event;
    const {width, height, depth, multiple, inlineMask, maskType} =
        STANDARD_ICON_DEFS[type];

    if (MASK_ICON_TYPES.has(type) && event.file?.path) {
        loadedMasks.set(
            `${event.file.path}#${type}:${event.resourceId}`,
            new WeakRef(data)
        );
    }

    const bitmapByteCount = (width * height * depth) / 8;
    const iconCount = multiple ? data.byteLength / bitmapByteCount : 1;
    // Captured handles may have extra trailing data beyond the icon and mask.
    return Array.from({length: iconCount}, (_, index) => {
        const rgba = new Uint8ClampedArray(width * height * 4);
        const imageOffset = index * bitmapByteCount;
        switch (depth) {
            case 1:
                for (let pixel = 0; pixel < width * height; pixel++) {
                    const byte = Math.floor(pixel / 8);
                    const bit = 0x80 >> (pixel % 8);
                    const color = data[imageOffset + byte] & bit ? 0 : 255;
                    const offset = pixel * 4;
                    rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = color;
                    rgba[offset + 3] =
                        !inlineMask || data[bitmapByteCount + byte] & bit
                            ? 255
                            : 0;
                }
                break;
            case 4:
            case 8: {
                const palette =
                    depth === 4 ? COLOR_PALETTE_16 : COLOR_PALETTE_256;
                for (let pixel = 0; pixel < width * height; pixel++) {
                    const colorIndex =
                        depth === 4
                            ? (data[pixel >> 1] >> (pixel % 2 ? 0 : 4)) & 0xf
                            : data[imageOffset + pixel];
                    const rgb = palette[colorIndex];
                    const offset = pixel * 4;
                    rgba[offset] = rgb >> 16;
                    rgba[offset + 1] = (rgb >> 8) & 0xff;
                    rgba[offset + 2] = rgb & 0xff;
                    rgba[offset + 3] = 255;
                }

                const maskData =
                    maskType && event.file?.path
                        ? loadedMasks
                              .get(
                                  `${event.file.path}#${maskType}:${event.resourceId}`
                              )
                              ?.deref()
                        : undefined;
                if (maskData) {
                    const maskBitmapByteCount = (width * height) / 8;
                    for (let pixel = 0; pixel < width * height; pixel++) {
                        const byte = Math.floor(pixel / 8);
                        const bit = 0x80 >> (pixel % 8);
                        rgba[pixel * 4 + 3] =
                            maskData[maskBitmapByteCount + byte] & bit
                                ? 255
                                : 0;
                    }
                }
                break;
            }
        }
        return {width, height, rgba};
    });
}

/**
 * Keep track of masks that we have loaded, so we can apply them when rendering
 * color versions of the icon.
 */
const loadedMasks = new Map<string, WeakRef<Uint8Array>>();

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

type IconBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
};

export function isIconResource(type: string): boolean {
    return (
        STANDARD_ICON_TYPES.includes(type) || OTHER_ICON_TYPES.includes(type)
    );
}

const STANDARD_ICON_DEFS: {
    [type: string]: {
        width: number;
        height: number;
        depth: 1 | 4 | 8;
        inlineMask?: boolean; // Has a mask following the pixel data, only supported for 1-bit
        maskType?: string; // Counterpart resource that has a mark, only supported for 4- and 8-bit
        multiple?: boolean;
    };
} = {
    "ICON": {
        width: 32,
        height: 32,
        depth: 1,
    },
    "SICN": {
        width: 16,
        height: 16,
        depth: 1,
        multiple: true,
    },
    // Mini
    "icm#": {
        width: 16,
        height: 12,
        depth: 1,
        inlineMask: true,
    },
    "icm4": {
        width: 16,
        height: 12,
        depth: 4,
        maskType: "icm#",
    },
    "icm8": {
        width: 16,
        height: 12,
        depth: 8,
        maskType: "icm#",
    },
    // Small
    "ics#": {
        width: 16,
        height: 16,
        depth: 1,
        inlineMask: true,
    },
    "ics4": {
        width: 16,
        height: 16,
        depth: 4,
        maskType: "ics#",
    },
    "ics8": {
        width: 16,
        height: 16,
        depth: 8,
        maskType: "ics#",
    },
    // Large
    "ICN#": {
        width: 32,
        height: 32,
        depth: 1,
        inlineMask: true,
    },
    "icl4": {
        width: 32,
        height: 32,
        depth: 4,
        maskType: "ICN#",
    },
    "icl8": {
        width: 32,
        height: 32,
        depth: 8,
        maskType: "ICN#",
    },
};

export const STANDARD_ICON_TYPES = Object.keys(STANDARD_ICON_DEFS);

const MASK_ICON_TYPES = new Set(
    Object.values(STANDARD_ICON_DEFS)
        .map(def => def.maskType)
        .filter(v => v)
);

const OTHER_ICON_TYPES = ["cicn", "icns"];

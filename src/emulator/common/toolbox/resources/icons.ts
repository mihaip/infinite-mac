import {
    type FieldReader,
    byteCount,
} from "@/emulator/common/toolbox/resources/fields";
import {pluralize} from "@/lib/strings";
import {BinaryReader, bytes, struct, u32} from "@/lib/binary";
import {
    BitMap,
    PixMap,
    bitmapDataSize,
    bitmapRowBytes,
    readColorTable,
} from "@/emulator/common/toolbox/quickdraw";
import {readColorTableFields} from "@/emulator/common/toolbox/resources/colors";
import {
    decodeIndexedBitmap,
    decodePixMap,
    type DecodedBitmap,
    decodeMonochromeBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";

/**
 * Decode standard (fixed size, system color palette) icon resources, including
 * masks and small-icon lists.
 *
 * See {@link https://developer.apple.com/library/archive/technotes/tn/tn1019.html}
 * and {@link https://developer.apple.com/library/archive/technotes/qd/qd_18.html}.
 */
export function decodeStandardIcons(
    {type, data}: {type: string; data: Uint8Array},
    maskData?: Uint8Array
): DecodedBitmap[] {
    const {width, height, depth, multiple, inlineMask} =
        STANDARD_ICON_DEFS[type];

    const bitmapByteCount = (width * height * depth) / 8;
    const iconCount = multiple ? data.byteLength / bitmapByteCount : 1;
    // Captured handles may have extra trailing data beyond the icon and mask.
    return Array.from({length: iconCount}, (_, index) => {
        let rgba;
        const iconData = data.subarray(index * bitmapByteCount);
        switch (depth) {
            case 1:
                rgba = decodeMonochromeBitmap(
                    width,
                    height,
                    iconData,
                    inlineMask
                );
                break;
            case 4:
            case 8: {
                rgba = decodeStandardColorIcon(
                    width,
                    height,
                    depth,
                    iconData,
                    maskData
                );
                break;
            }
        }
        return {width, height, rgba};
    });
}

/** The companion resource containing the mask for a standard color icon. */
export function standardIconMaskType(type: string): string | undefined {
    return STANDARD_ICON_DEFS[type]?.maskType;
}

/** Prefer color members of a classic icon family, at the requested size. */
export function iconFamilyTypes(
    type: string,
    small: boolean
): readonly string[] {
    const definition = STANDARD_ICON_DEFS[type];
    if (!definition?.inlineMask && !definition?.maskType) return [type];
    const preferredSize = small ? 16 : 32;
    return Object.entries(STANDARD_ICON_DEFS)
        .filter(
            ([, icon]) =>
                icon.inlineMask === true || icon.maskType !== undefined
        )
        .sort(([, a], [, b]) => {
            const preferredSizeOrder =
                Number(b.height === preferredSize) -
                Number(a.height === preferredSize);
            return (
                preferredSizeOrder || b.height - a.height || b.depth - a.depth
            );
        })
        .map(([type]) => type);
}

/**
 * Read the inline headers and sequential data blocks in a compiled cicn.
 */
export function decodeCicn({data}: {data: Uint8Array}): DecodedBitmap[] {
    const reader = new BinaryReader(data);
    const {iconPMap, iconMask, iconBMap} = reader.read(ColorIconHeader);
    const mask = reader.bytes(bitmapDataSize(iconMask));
    reader.bytes(bitmapDataSize(iconBMap));
    const palette = readColorTable(reader);
    const pixels = reader.bytes(bitmapDataSize(iconPMap));
    return [
        decodePixMap(iconPMap, pixels, palette, {
            data: mask,
            rowBytes: bitmapRowBytes(iconMask),
        }),
    ];
}

/**
 * Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'cicn'
 * (headers, mask, bitmap, color table, pixels).
 */
export function readCicnFields(r: FieldReader): void {
    const {iconPMap, iconMask, iconBMap} = r.read(
        "Color icon",
        ColorIconHeader
    );
    r.read("Mask data", bytes(bitmapDataSize(iconMask)), byteCount);
    r.read("Monochrome data", bytes(bitmapDataSize(iconBMap)), byteCount);
    r.group("Color table", () => {
        const count = readColorTableFields(r);
        return `${count} ${pluralize(count, "color")}`;
    });
    r.read("Pixel data", bytes(bitmapDataSize(iconPMap)), byteCount);
}

export function isIconResource(type: string): boolean {
    return (
        STANDARD_ICON_TYPES.includes(type) || OTHER_ICON_TYPES.includes(type)
    );
}

function decodeStandardColorIcon(
    width: number,
    height: number,
    depth: 4 | 8,
    data: Uint8Array,
    maskData?: Uint8Array
): Uint8ClampedArray {
    const maskRowBytes = Math.ceil(width / 8);
    return decodeIndexedBitmap({
        width,
        height,
        depth,
        rowBytes: Math.ceil((width * depth) / 8),
        data,
        palette: depth === 4 ? COLOR_PALETTE_16 : COLOR_PALETTE_256,
        mask: maskData
            ? {
                  data: maskData.subarray(maskRowBytes * height),
                  rowBytes: maskRowBytes,
              }
            : undefined,
    });
}

// MPW Interfaces/CIncludes/Quickdraw.h, CIcon prefix; serialized by
// Interfaces/RIncludes/Types.r, type 'cicn', with an iconData handle placeholder.
export const ColorIconHeader = struct({
    iconPMap: PixMap,
    iconMask: BitMap,
    iconBMap: BitMap,
    iconData: u32,
});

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

const OTHER_ICON_TYPES = ["cicn", "icns"];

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

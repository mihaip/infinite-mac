import {
    decodeColorBitmap,
    type DecodedBitmap,
    decodeMonochromeBitmap,
} from "@/emulator/common/toolbox/bitmaps";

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
}): DecodedBitmap[] {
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
                const maskData =
                    maskType && event.file?.path
                        ? loadedMasks
                              .get(
                                  `${event.file.path}#${maskType}:${event.resourceId}`
                              )
                              ?.deref()
                        : undefined;
                rgba = decodeColorBitmap(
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

/**
 * Keep track of masks that we have loaded, so we can apply them when rendering
 * color versions of the icon.
 */
const loadedMasks = new Map<string, WeakRef<Uint8Array>>();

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

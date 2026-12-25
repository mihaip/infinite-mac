import {BinaryReader, struct, bytes, i16, u32} from "@/lib/binary";
import {
    decodeMonochromeBitmap,
    decodePixMap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {
    PixMap,
    bitmapDataSize,
    readColorTable,
} from "@/emulator/common/toolbox/quickdraw";

export const PATTERN_TYPES = ["PAT ", "PAT#", "ppat", "ppt#"];

export function decodePatterns({
    type,
    data,
}: {
    type: string;
    data: Uint8Array;
}): DecodedBitmap[] {
    const reader = new BinaryReader(data);
    switch (type) {
        case "PAT ":
            return [readPattern(reader)];
        case "PAT#": {
            const count = reader.u16();
            return Array.from({length: count}, () => readPattern(reader));
        }
        case "ppat":
            return [readPixelPattern(reader)];
        case "ppt#": {
            const count = reader.u16();
            const offsets = Array.from({length: count}, () => reader.u32());
            // Each embedded ppat has its own offset origin.
            // https://github.com/fuzziqersoftware/resource_dasm/blob/master/src/ResourceFile.cc
            return offsets.map((offset, index) =>
                readPixelPattern(
                    reader.subarray(
                        offset,
                        offsets[index + 1] ?? data.byteLength
                    )
                )
            );
        }
        default:
            throw new Error(`Unsupported pattern resource: ${type}`);
    }
}

function readPattern(reader: BinaryReader): DecodedBitmap {
    const data = reader.bytes(PATTERN_BYTES);
    return {
        width: PATTERN_SIZE,
        height: PATTERN_SIZE,
        rgba: decodeMonochromeBitmap(PATTERN_SIZE, PATTERN_SIZE, data),
    };
}

function readPixelPattern(reader: BinaryReader): DecodedBitmap {
    const pattern = reader.read(PixPatResourceHeader);
    if (pattern.patType === OLD_PATTERN) {
        return readPattern(new BinaryReader(pattern.pat1Data));
    }
    if (pattern.patType !== NEW_PATTERN) {
        throw new Error(`Unsupported pixel pattern type: ${pattern.patType}`);
    }
    const map = reader.at(pattern.patMap).read(PixMap);
    const pixels = reader.at(pattern.patData).bytes(bitmapDataSize(map));
    const palette = readColorTable(reader.at(map.pmTable));
    return decodePixMap(map, pixels, palette);
}

const PATTERN_SIZE = 8;
const PATTERN_BYTES = 8;
const OLD_PATTERN = 0;
const NEW_PATTERN = 1;

// Compiled ppat resources use resource-relative offsets instead of handles.
// https://dev.os9.ca/techpubs/mac/QuickDraw/QuickDraw-266.html
const PixPatResourceHeader = struct({
    patType: i16,
    patMap: u32,
    patData: u32,
    patXData: u32,
    patXValid: i16,
    patXMap: u32,
    pat1Data: bytes(PATTERN_BYTES),
});

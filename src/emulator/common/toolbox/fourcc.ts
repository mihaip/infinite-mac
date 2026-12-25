import {type BinaryType} from "@/lib/binary";
import {macRoman} from "@/emulator/common/toolbox/strings";

/** Display the four bytes using the classic MacRoman convention. */
export function fourCCToString(value: number): string {
    const bytes = Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value);
    return macRoman.decode(bytes);
}

/** MacTypes.h, OSType: a four-character code, stored in file byte order. */
export const OSType: BinaryType<string> = {
    byteLength: 4,
    read: reader => fourCCToString(reader.u32()),
};

import {u16} from "@/lib/binary";
import {type FieldReader} from "@/emulator/common/toolbox/resource-fields";

export const macRoman = new TextDecoder("macintosh");

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'STR ' (pstring). */
export function readStringFields(reader: FieldReader): void {
    reader.string("Text");
}

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'STR#' (StringArray). */
export function readStringListFields(reader: FieldReader): void {
    const count = reader.read("String count", u16);
    for (let index = 1; index <= count; index++) {
        reader.string(`String ${index}`);
    }
}

export function pstring(
    data: Uint8Array,
    offset: number,
    maxLength: number
): string {
    const length = data[offset];
    if (
        length === undefined ||
        length > maxLength ||
        offset + 1 + length > data.length
    ) {
        throw new Error(
            `Invalid Pascal string (offset: ${offset}, maxLength: ${maxLength}, got length ${length})`
        );
    }
    return macRoman.decode(data.subarray(offset + 1, offset + 1 + length));
}

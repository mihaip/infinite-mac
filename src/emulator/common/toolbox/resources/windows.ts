import {i16, u16, u32} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    type FieldReader,
    hex,
    paddedBoolean,
} from "@/emulator/common/toolbox/resources/fields";

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'WIND'. */
export function readWindowResourceFields(r: FieldReader): void {
    readWindowFields(r);
    r.string("Title");
    readPositioning(r);
}

/** Common prefix of types 'WIND' and 'DLOG' in MPW Interfaces/RIncludes/Types.r. */
export function readWindowFields(r: FieldReader): void {
    r.read("Bounds", Rect);
    r.read("Definition ID", i16);
    r.read("Visible", u16, paddedBoolean);
    r.read("Close box", u16, paddedBoolean);
    r.read("Reference constant", u32, hex);
}

/**
 * Source: MPW Interfaces/RIncludes/Types.r, SystemSevenOrLater fields of
 * 'WIND', 'DLOG', and 'ALRT'.
 */
export function readPositioning(r: FieldReader): void {
    // System 7 added an optional word-aligned positioning constant.
    if (r.remaining) r.alignToWord();
    if (r.remaining) r.read("Positioning", u16, hex);
}

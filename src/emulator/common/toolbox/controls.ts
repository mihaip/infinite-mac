import {i16, u16, u32} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    type FieldReader,
    hex,
    paddedBoolean,
} from "@/emulator/common/toolbox/resource-fields";

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'CNTL'. */
export function readControlFields(r: FieldReader): void {
    r.read("Bounds", Rect);
    r.read("Value", i16);
    r.read("Visible", u16, paddedBoolean);
    r.read("Maximum", i16);
    r.read("Minimum", i16);
    r.read("Definition ID", i16);
    r.read("Reference constant", u32, hex);
    r.string("Title");
}

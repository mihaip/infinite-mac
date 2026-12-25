import {i16, u8, u16, u32} from "@/lib/binary";
import {
    type FieldReader,
    hex,
    reference,
    textStyle,
} from "@/emulator/common/toolbox/resources/fields";
import {macRoman} from "@/emulator/common/toolbox/strings";

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'MENU'. */
export function readMenuFields(r: FieldReader): void {
    r.read("Menu ID", i16);
    r.read("Width", i16);
    r.read("Height", i16);
    // Loading a menu can replace the MDEF ID and reserved word with a handle.
    r.read("Definition slot", u32, hex);
    const flags = r.read("Enable flags", u32, hex);
    r.string("Title");
    for (let i = 1; r.nextByte !== 0; i++) {
        r.group(`Item ${i}`, () => {
            const title = r.string("Title");
            r.read("Icon number", u8);
            r.read("Key equivalent", u8, character);
            r.read("Mark character", u8, character);
            r.read("Style flags", u8, textStyle);
            const enabled = i > 31 || (flags & (1 << i)) !== 0;
            return enabled ? title : `${title} (disabled)`;
        });
    }
    r.skipByte();
}

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'MBAR' (MenuArray). */
export function readMenuBarFields(r: FieldReader): void {
    const count = r.read("Menu count", u16);
    for (let i = 1; i <= count; i++) {
        r.read(`Menu ${i}`, i16, reference("MENU"));
    }
}

function character(value: number) {
    return value >= 32
        ? `${macRoman.decode(Uint8Array.of(value))} (${value})`
        : String(value);
}

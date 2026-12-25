import {bytes, i8, i16, u8, u16, u32} from "@/lib/binary";
import {
    byteCount,
    flags,
    hex,
    textStyle,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";

/** Source: Fonts.r (formerly SysTypes.r), type 'FOND'; ResEdit's FOND template. */
export function readFontFamilyFields(r: FieldReader): void {
    r.read("Flags", u16, flags(FONT_FAMILY_FLAGS));
    r.read("Family ID", i16);
    r.read("First character", u16);
    r.read("Last character", u16);
    for (const name of ["Ascent", "Descent", "Leading", "Maximum width"]) {
        r.read(name, i16, fixedWidth);
    }
    r.read("Width table offset", u32, hex);
    r.read("Kerning table offset", u32, hex);
    r.read("Style table offset", u32, hex);
    r.group("Style properties", () => {
        r.read("Reserved", u16, hex);
        for (const style of [
            "Bold",
            "Italic",
            "Underline",
            "Outline",
            "Shadow",
            "Condensed",
            "Extended",
        ]) {
            r.read(`${style} extra width`, i16, fixedWidth);
        }
        r.read("Reserved", u16, hex);
        return "Style width adjustments";
    });
    r.read("International reserved", u32, hex);
    r.read("Version", u16);
    const last = r.read("Font count minus one", i16);
    for (let i = 0; i <= last; i++) {
        r.group(`Font ${i + 1}`, () => {
            const size = r.read("Size", u16);
            r.read("Style", u16, textStyle);
            const id = r.read("Font resource ID", i16);
            return `${size} point · Resource ${id}`;
        });
    }
    // ResEdit's template leaves the offset-based width/kerning/style tables opaque.
    if (r.remaining) r.read("Font tables", bytes(r.remaining), byteCount);
}

/** Source: Fonts.r, type 'FWID' (header includes row width in words). */
export function readFontWidthFields(r: FieldReader): void {
    r.read("Font type", u16, flags(FONT_TYPE_FLAGS));
    for (const name of [
        "First character",
        "Last character",
        "Maximum width",
        "Maximum kern",
        "Negative descent",
        "Font rectangle width",
        "Font rectangle height",
    ]) {
        r.read(name, i16);
    }
    r.read("Offset/width table location", u16, hex);
    for (const name of ["Ascent", "Descent", "Leading", "Row width (words)"]) {
        r.read(name, i16);
    }
    for (let i = 0; r.remaining; i++) {
        r.group(`Character ${i}`, () => {
            const offset = r.read("Offset", i8);
            const width = r.read("Width", u8);
            return `Offset ${offset}, width ${width}`;
        });
    }
}

/** Source: Fonts.r, type 'FRSV', ReservedFontArray (9-bit family, 7-bit size). */
export function readReservedFontFields(r: FieldReader): void {
    const count = r.read("Font count", u16);
    for (let i = 1; i <= count; i++) {
        r.read(`Font ${i}`, u16, value => {
            const family = value >>> 7;
            const size = value & 0x7f;
            return `FOND ${family} · ${size} point`;
        });
    }
}

/** Source: ResEdit 2.1.3, TMPL 'FDIR'. */
export function readFontDirectoryFields(r: FieldReader): void {
    for (let i = 1; r.remaining; i++) r.read(`Directory ${i}`, u32);
}

function fixedWidth(value: number): string {
    return String(value / 4096);
}

// Fonts.r, 'FOND' Flags Word.
const FONT_FAMILY_FLAGS: Record<number, string> = {
    0x8000: "Fixed-width font",
    0x4000: "Ignore fractional width table",
    0x2000: "Use integer extra widths",
    0x1000: "Ignore fractional-width setting",
    0x0800: "Do not adjust character spacing",
    0x0002: "Has character width table",
    0x0001: "Has image height table",
};
// Fonts.r, 'FONT' Font Type Flags; FWID uses the same fontType word.
const FONT_TYPE_FLAGS: Record<number, string> = {
    0x4000: "Do not expand font",
    0x2000: "Fixed-width font",
    0x0200: "Color font",
    0x0100: "Synthetic font",
    0x0080: "Has font color table",
    0x0002: "Has character width table",
    0x0001: "Has image height table",
};

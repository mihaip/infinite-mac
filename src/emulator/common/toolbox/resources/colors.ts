import {bytes, u16, u32} from "@/lib/binary";
import {
    ColorSpec,
    ColorTableHeader,
    RGBColor,
} from "@/emulator/common/toolbox/quickdraw";
import {
    byteCount,
    flags,
    hex,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";

/** Sources: Types.r, types 'clut', 'actb', 'cctb', 'dctb', 'fctb', and 'wctb'. */
export function readColorTableFields(r: FieldReader): number {
    const {ctSize} = r.read("Header", ColorTableHeader);
    for (let i = 0; i <= ctSize; i++) {
        r.read(`Color ${i}`, ColorSpec);
    }
    return ctSize + 1;
}

/** Source: Palettes.r (formerly Types.r), type 'pltt', ColorInfo. */
export function readPaletteFields(r: FieldReader): void {
    const count = r.read("Color count", u16);
    r.read("Reserved", bytes(14), byteCount);
    for (let i = 0; i < count; i++) {
        r.group(`Color ${i}`, () => {
            const {red, green, blue} = r.read("RGB", RGBColor);
            r.read("Usage", u16, flags(PALETTE_USAGE_FLAGS));
            r.read("Tolerance", u16);
            r.read("Private flags", u16, hex);
            r.read("Private", u32, hex);
            return `${red}, ${green}, ${blue}`;
        });
    }
}

// Palettes.h, ColorInfo.ciUsage. NSetPalette's update options are separate.
const PALETTE_USAGE_FLAGS: Record<number, string> = {
    0x0001: "Dithered",
    0x0002: "Match within tolerance",
    0x0004: "Animated",
    0x0008: "Explicit color index",
    0x0010: "White",
    0x0020: "Black",
    0x0100: "Exclude 2-bit grayscale displays",
    0x0200: "Exclude 2-bit color displays",
    0x0400: "Exclude 4-bit grayscale displays",
    0x0800: "Exclude 4-bit color displays",
    0x1000: "Exclude 8-bit grayscale displays",
    0x2000: "Exclude 8-bit color displays",
};

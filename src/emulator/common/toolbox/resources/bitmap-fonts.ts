import {BinaryReader, bytes, i16, u16} from "@/lib/binary";
import {
    decodeIndexedBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {readColorTable} from "@/emulator/common/toolbox/quickdraw";
import {macRoman} from "@/emulator/common/toolbox/strings";
import {
    byteCount,
    FieldReader,
    flags,
    hex,
    reference,
} from "@/emulator/common/toolbox/resources/fields";

// Search order for bitmap associations (Inside Macintosh: Text, p. 4-96).
export const BITMAP_FONT_TYPES = ["NFNT", "FONT"] as const;

export type BitmapFont = ReturnType<typeof readHeaderAndBitImage> & {
    glyphs: BitmapGlyph[];
};
export type BitmapGlyph = {
    label: string;
    x: number;
    width: number;
    offset: number;
    missing: boolean;
    leftSideBearing: number;
    advanceWidth: number;
    fractionalWidth?: number;
    imageTop?: number;
    imageHeight?: number;
};

/** Inside Macintosh: Text, “A Brief History of Font Resource Use”.
 * Only the original FONT IDs pack a family and point size. MPW SysTypes.r
 * uses the same 9/7-bit split in the 'FRSV' ReservedFontArray.
 */
export function fontIdParts(id: number): {family: number; size: number} {
    return {family: (id & 0xffff) >>> 7, size: id & 0x7f};
}

/** Sources: MPW SysTypes.r, 'FONT' and 'NFNT', and Inside Macintosh: Text,
 * Font Manager, “The Bitmapped Font ('NFNT') Resource”.
 */
export function readBitmapFontFields(r: FieldReader, resourceId: number): void {
    // A zero-point FONT carries just the family name in the resource map.
    if (!r.remaining) {
        const {family} = fontIdParts(resourceId);
        r.read("Family", bytes(0), () => reference("FOND")(family));
        return;
    }
    const {first, count, widthOffset, type, kernMax} = readHeaderAndBitImage(r);

    // The missing glyph's right edge needs one extra location, even on
    // fonts that omit the width/offset table's final word.
    function table(
        name: string,
        format: (value: number) => string,
        endLabel = "End of table"
    ) {
        r.group(name, () => {
            for (let i = 0; i < count; i++) {
                r.read(glyphLabel(first, count, i), u16, format);
            }
            if (r.remaining >= 2) r.read(endLabel, u16, hex);
            return `${count} entries`;
        });
    }
    table("Bitmap location table", x => `${x} px`, "End of bit image");
    if (widthOffset > r.position) {
        r.read("Padding", bytes(widthOffset - r.position), byteCount);
    }
    table("Width/offset table", value => {
        if (value === MISSING) return "Missing";
        const leftSideBearing = (value >>> 8) + kernMax;
        const advanceWidth = value & 0xff;
        return `Left-side bearing ${leftSideBearing} px · Advance width ${advanceWidth} px`;
    });
    if (type & HAS_WIDTHS) {
        table("Glyph-width table", value => `${value / 256} px`);
    }
    if (type & HAS_HEIGHTS) {
        table(
            "Image height table",
            value => `Top ${value >>> 8} px · Height ${value & 0xff} px`
        );
    }
    if (r.remaining) r.read("Extra data", bytes(r.remaining), byteCount);
}

/** Sources: MPW Fonts.h, FontRec, and SysTypes.r, 'FONT', 'NFNT' and 'FWID'. */
export function readFontHeader(r: FieldReader): {
    type: number;
    first: number;
    count: number;
    depth: 1 | 2 | 4 | 8;
    height: number;
    kernMax: number;
    ascent: number;
    descent: number;
    leading: number;
    rowBytes: number;
    bitmapLength: number;
    widthOffset: number;
} {
    const depth = DEPTHS[(r.peek(u16) >> 2) & 3];
    const type = r.read("Font type", u16, value => {
        const description = flags(FONT_TYPE_FLAGS)(value);
        return `${description}\n${depth}-bit pixels`;
    });
    const first = r.read("First character code", u16, characterLabel);
    const last = r.read("Last character code", u16, characterLabel);
    r.read("Maximum width", i16);
    const kernMax = r.read("Maximum kerning", i16);
    const high = r.peek(i16) > 0;
    const nDescent = r.read(
        high ? "Table offset high word" : "Negated descent",
        i16
    );
    r.read("Font rectangle width", i16);
    const height = r.read("Font rectangle height", u16);
    // SysTypes.r's WidthTable-Offset expression and FontMgr.a both count
    // words from owTLoc itself. A positive nDescent supplies the high word.
    const highWords = Math.max(0, nDescent) * 0x10000;
    const base = r.position + highWords * 2;
    const low = r.read("Offset to width/offset table", u16, words =>
        hex(base + words * 2)
    );
    const ascent = r.read("Maximum ascent", i16);
    const descent = r.read("Maximum descent", i16);
    const leading = r.read("Leading", i16);
    const rowWords = r.read("Bit image row width (words)", u16);
    const rowBytes = rowWords * 2 * depth;
    return {
        type,
        first,
        count: last - first + 2,
        depth,
        kernMax,
        height,
        ascent,
        descent,
        leading,
        rowBytes,
        bitmapLength: rowBytes * height,
        widthOffset: base + low * 2,
    };
}

/** Source: Inside Macintosh: Text, Font Manager, FontRec and glyph data tables. */
export function parseBitmapFont(data: Uint8Array): BitmapFont {
    const r = new FieldReader(data);
    const font = readHeaderAndBitImage(r);
    const {count, first, kernMax, widthOffset} = font;
    const locations = new BinaryReader(data).at(r.position);
    const widths = new BinaryReader(data).at(widthOffset);
    const tableBytes = (count + 1) * 2;
    const fractional =
        font.type & HAS_WIDTHS
            ? widths.at(widthOffset + tableBytes)
            : undefined;
    const heights =
        font.type & HAS_HEIGHTS
            ? widths.at(widthOffset + (fractional ? 2 : 1) * tableBytes)
            : undefined;
    let x = locations.u16();
    const glyphs = Array.from({length: count}, (_, i) => {
        const start = x;
        x = locations.u16();
        const offset = widths.position;
        const metrics = widths.u16();
        const missing = metrics === MISSING;
        return {
            label: glyphLabel(first, count, i),
            x: start,
            width: x - start,
            offset,
            missing,
            leftSideBearing: missing ? 0 : kernMax + (metrics >>> 8),
            advanceWidth: missing ? 0 : metrics & 0xff,
            fractionalWidth: fractional ? fractional.u16() / 256 : undefined,
            imageTop: heights?.u8(),
            imageHeight: heights?.u8(),
        };
    });
    return {...font, glyphs};
}

/** Decode the bit image table. Inside Macintosh: Text, “The Font
 * Type Element”, specifies the optional same-ID 'fctb' for bit 7.
 */
export function decodeFontBitmap(
    font: BitmapFont,
    colors?: Uint8Array
): DecodedBitmap {
    const {rowBytes, height, depth, bitmap} = font;
    const width = (rowBytes * 8) / depth;
    const rgba = decodeIndexedBitmap({
        width,
        height,
        depth,
        rowBytes,
        data: bitmap,
        palette: fontPalette(font, colors),
    });
    // Overhanging letters must not erase the ink of their neighbors.
    for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i] === 255 && rgba[i + 1] === 255 && rgba[i + 2] === 255) {
            rgba[i + 3] = 0;
        }
    }
    return {width, height, rgba};
}

export function glyphForCharacter(
    font: BitmapFont,
    character: string
): BitmapGlyph {
    const code = MAC_ROMAN.indexOf(character);
    const index = code - font.first;
    const glyph = font.glyphs[index];
    return glyph && !glyph.missing ? glyph : font.glyphs[font.count - 1];
}

export function characterLabel(code: number): string {
    if (code === 32) return `${hex(code)} · Space`;
    if (code < 32 || code === 127 || !MAC_ROMAN[code]) return hex(code);
    return `${hex(code)} · ${MAC_ROMAN[code]}`;
}

function glyphLabel(first: number, count: number, index: number): string {
    return index === count - 1
        ? "Missing glyph"
        : characterLabel(first + index);
}

function fontPalette({type, depth}: BitmapFont, colors?: Uint8Array): number[] {
    if (colors && type & HAS_COLORS) {
        try {
            return readColorTable(new BinaryReader(colors));
        } catch (error) {
            console.warn(
                "Could not read font color table, using grayscale",
                error
            );
        }
    }
    const levels = (1 << depth) - 1;
    return Array.from(
        {length: levels + 1},
        (_, i) => (255 - (i * 255) / levels) * 0x010101
    );
}

function readHeaderAndBitImage(r: FieldReader) {
    const header = readFontHeader(r);
    if (header.bitmapLength > r.remaining || header.count < 1) {
        throw new Error("Incomplete bitmapped font.");
    }
    const bitmap = r.read(
        "Bit image table",
        bytes(header.bitmapLength),
        byteCount
    );
    return {...header, bitmap};
}

const MAC_ROMAN = macRoman.decode(Uint8Array.from({length: 256}, (_, i) => i));
const DEPTHS = [1, 2, 4, 8] as const;
const MISSING = 0xffff;
const HAS_COLORS = 0x0080;
const HAS_WIDTHS = 0x0002;
const HAS_HEIGHTS = 0x0001;

// MPW SysTypes.r, 'FONT' Font Type Flags. FWID uses the same fontType word.
const FONT_TYPE_FLAGS: Record<number, string> = {
    0x4000: "Do not expand font",
    0x2000: "Fixed-width font",
    0x0200: "Color font",
    0x0100: "Synthetic font",
    [HAS_COLORS]: "Has font color table",
    [HAS_WIDTHS]: "Has glyph-width table",
    [HAS_HEIGHTS]: "Has image height table",
};

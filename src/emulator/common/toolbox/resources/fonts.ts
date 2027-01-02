import {BinaryReader, bytes, i8, i16, struct, u8, u16, u32} from "@/lib/binary";
import {pluralize} from "@/lib/strings";
import {macRoman} from "@/emulator/common/toolbox/strings";
import {
    byteCount,
    flags,
    hex,
    reference,
    textStyle,
    textStyleNames,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {
    characterLabel,
    fontIdParts,
    readFontHeader,
} from "@/emulator/common/toolbox/resources/bitmap-fonts";

/** Source: MPW SysTypes.r, 'finf' (numbered fonts). */
export function readFontInfoFields(r: FieldReader): void {
    const count = r.read("Font count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Font ${i}`, () => {
            const family = r.read("Family", i16, reference("FOND"));
            const style = r.read("Style", u16, textStyle);
            const size = r.read("Size", i16);
            return {
                value: `FOND ${family} · ${fontDescription(size, style)}`,
                reference: {type: "FOND", resourceId: family},
            };
        });
    }
}

/** Source: MPW CTBTypes.r, 'flst' (named fonts). */
export function readFontListFields(r: FieldReader): void {
    const count = r.read("Font count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Font ${i}`, () => {
            const name = r.string("Family");
            r.alignToWord();
            const style = r.read("Style", u16, textStyle);
            const size = r.read("Size", i16);
            r.read("Drawing mode", i16);
            return `${name} · ${fontDescription(size, style)}`;
        });
    }
}

/** Source: MPW SysTypes.r, 'resf', FamilyArray and FontRecord. */
export function readReservedFontFamilyFields(r: FieldReader): void {
    const count = r.read("Family count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Family ${i}`, () => {
            const name = r.string("Name");
            r.alignToWord();
            const fonts = r.read("Font count", u16);
            for (let j = 1; j <= fonts; j++) {
                r.group(`Font ${j}`, () => {
                    const size = r.read("Size", i16);
                    const style = r.read("Style", u16, textStyle);
                    return fontDescription(size, style);
                });
            }
            return name;
        });
    }
}

/** Sources: MPW SysTypes.r, 'FOND' and Inside Macintosh: Text,
 * “The Font Family ('FOND') Resource”, pp. 4-90–4-107.
 */
export function readFontFamilyFields(r: FieldReader): void {
    r.read("Flags", u16, flags(FONT_FAMILY_FLAGS));
    r.read("Family ID", i16);
    const first = r.read("First character", u16);
    const last = r.read("Last character", u16);
    for (const name of [
        "Maximum ascent",
        "Maximum descent",
        "Maximum leading",
        "Maximum glyph width",
    ]) {
        r.read(name, i16, formatEm);
    }

    // The three offsets are absolute and their tables can appear in any order.
    // Restore the header cursor so selecting a group selects its four-byte offset.
    let firstTable = r.position + r.remaining;
    let tablesEnd = 0;
    function table(name: string, read: () => string) {
        if (!r.peek(u32)) {
            r.read(name, u32, () => "None");
            return;
        }
        r.group(name, () => {
            const offset = r.read("Offset", u32, hex);
            const next = r.position;
            firstTable = Math.min(firstTable, offset);
            r.seek(offset);
            try {
                const summary = read();
                tablesEnd = Math.max(tablesEnd, r.position);
                return `${hex(offset)} · ${summary}`;
            } finally {
                r.seek(next);
            }
        });
    }

    table("Family glyph-width table", () =>
        readStyleTables(r, () => readGlyphWidths(r, first, last))
    );
    table("Kerning table", () => readStyleTables(r, () => readKerningPairs(r)));
    table("Style-mapping table", () => readStyleMap(r));

    r.group("Style properties", () => {
        for (const style of [
            "Plain",
            "Bold",
            "Italic",
            "Underline",
            "Outline",
            "Shadow",
            "Condensed",
            "Extended",
        ]) {
            r.read(`${style} extra width`, i16, formatEm);
        }
        r.read("Reserved", u16, hex);
        return "Style width adjustments";
    });
    r.read("International information", u32, hex);
    r.read("Version", u16);
    const count = readCount(r, "Font association count");
    for (let i = 1; i <= count; i++) {
        r.group(`Font association ${i}`, () => {
            const size = r.read("Size", u16);
            const style = r.read("Style", u16, textStyle);
            const type = size ? "NFNT" : "sfnt";
            const id = r.read("Font resource ID", i16, id => ({
                value: String(id),
                reference: {type, resourceId: id},
            }));
            const description = size
                ? fontDescription(size, style)
                : ["Outline", ...textStyleNames(style)].join(" · ");
            return {
                value: `${description} · Resource ${id}`,
                reference: {type, resourceId: id},
            };
        });
    }

    if (r.position < firstTable) readBoundingBoxes(r, firstTable);
    if (r.position < firstTable) {
        r.read("Additional data", bytes(firstTable - r.position), byteCount);
    }
    if (tablesEnd) r.seek(tablesEnd);
}

/** NFNT IDs are arbitrary. Only the FOND association table gives their
 * size and style. Source: MPW Fonts.h, FamRec, FontAssoc and AsscEntry.
 */
export function bitmapFontDescription(
    data: Uint8Array,
    resourceId: number
): string | undefined {
    const r = new BinaryReader(data).at(FAMILY_RECORD_SIZE);
    if (r.position + 2 > data.length) return;
    const last = r.i16();
    for (
        let i = 0;
        i <= last && r.position + ASSOCIATION_SIZE <= data.length;
        i++
    ) {
        const size = r.u16();
        const style = r.u16();
        const id = r.i16();
        if (size && id === resourceId) return fontDescription(size, style);
    }
}

/** Source: MPW SysTypes.r, type 'FWID'. */
export function readFontWidthFields(r: FieldReader): void {
    const {first} = readFontHeader(r);
    for (let code = first; r.remaining; code++) {
        r.group(characterLabel(code), () => {
            const offset = r.read("Offset", i8);
            const width = r.read("Width", u8);
            return `Offset ${offset}, width ${width}`;
        });
    }
}

/** Source: MPW SysTypes.r, type 'FRSV', ReservedFontArray. */
export function readReservedFontFields(r: FieldReader): void {
    const count = r.read("Font count", u16);
    for (let i = 1; i <= count; i++) {
        r.read(`Font ${i}`, u16, value => {
            const {family, size} = fontIdParts(value);
            return `FOND ${family} · ${size} point`;
        });
    }
}

/** Source: ResEdit 2.1.3, TMPL 'FDIR'. */
export function readFontDirectoryFields(r: FieldReader): void {
    for (let i = 1; r.remaining; i++) r.read(`Directory ${i}`, u32);
}

/** Inside Macintosh: Text, “The Family Glyph-Width Table” and “The Font Family Kerning Table”. */
function readStyleTables(r: FieldReader, read: () => string): string {
    const count = readCount(r, "Style count");
    for (let i = 0; i < count; i++) {
        r.group(styleName(r.peek(u16)), () => {
            r.read("Style", u16, textStyle);
            return read();
        });
    }
    return `${count} ${pluralize(count, "style")}`;
}

function readGlyphWidths(r: FieldReader, first: number, last: number): string {
    for (let code = first; code <= last; code++) {
        r.read(characterLabel(code), i16, formatEm);
    }
    r.read("Missing glyph", i16, formatEm);
    r.read("Reserved", u16, hex);
    const count = last - first + 1;
    return `${count} ${pluralize(count, "character")}`;
}

function readKerningPairs(r: FieldReader): string {
    // MPW SysTypes.r and shipping fonts use a pair count here, despite
    // Inside Macintosh describing kernLength as a byte length.
    const count = r.read("Pair count", u16);
    for (let i = 1; i <= count; i++) {
        r.read(`Pair ${i}`, KernPair, ({characters, adjustment}) => {
            const pair = macRoman.decode(characters).replaceAll(" ", "␣");
            return `${pair} · ${formatEm(adjustment)}`;
        });
    }
    return `${count} ${pluralize(count, "pair")}`;
}

// Fonts.h, KernPair.
const KernPair = struct({characters: bytes(2), adjustment: i16});

/** Inside Macintosh: Text, “The Offset Table” and “The Bounding-Box Table”. */
function readBoundingBoxes(r: FieldReader, end: number) {
    const start = r.position;
    // Apple warns that ffVersion is unreliable (Inside Macintosh: Text, p. 4-94).
    // Mac OS 9's VT102Font, for example, has a trailing name here. The offset
    // array and the bounding-box count must fit before the next table.
    const available = end - start;
    const offsetCount = r.peek(i16) + 1;
    const offsetTableSize = i16.byteLength + offsetCount * u32.byteLength;
    if (offsetCount <= 0 || offsetTableSize + i16.byteLength > available) {
        return;
    }

    const count = readCount(r, "Table offset count");
    const offset = r.read("Bounding box offset", u32, value =>
        hex(start + value)
    );
    for (let i = 2; i <= count; i++) {
        r.read(`Table ${i} offset`, u32, value => hex(start + value));
    }
    r.seek(start + offset);
    r.group("Bounding-box table", () =>
        readStyleTables(r, () => {
            const left = r.read("Left", i16, formatEm);
            const bottom = r.read("Bottom", i16, formatEm);
            const right = r.read("Right", i16, formatEm);
            const top = r.read("Top", i16, formatEm);
            return `${formatEm(right - left)} × ${formatEm(top - bottom)}`;
        })
    );
}

/** Inside Macintosh: Text, “The Style-Mapping Table”, listing 4-4. */
function readStyleMap(r: FieldReader): string {
    const start = r.position;
    r.read("Font class", u16, hex);
    const encoding = r.read("Glyph encoding offset", u32, offset =>
        offset ? hex(start + offset) : "None"
    );
    r.read("Reserved", u32, hex);

    // Look ahead to the Pascal strings. Entry 1 is the base name. Other
    // entries referenced by the style map are lists of suffix indexes.
    const indexes = r.peek(bytes(STYLE_COUNT));
    const names = new BinaryReader(r.peek(bytes(r.remaining))).at(STYLE_COUNT);
    const count = names.u16();
    const strings: Uint8Array[] = [];
    for (let i = 1; i <= count; i++) strings[i] = names.bytes(names.u8());
    const base = macRoman.decode(strings[1]);

    function postScriptName(index: number) {
        if (!index || index > count) return "None";
        if (index === 1) return base;
        const suffix = Array.from(strings[index], part =>
            macRoman.decode(strings[part])
        );
        return base + suffix.join("");
    }

    r.group("PostScript names", () => {
        for (let i = 0; i < STYLE_COUNT; i++) {
            // Printer styles omit the QuickDraw underline bit.
            const style = (i & 3) | ((i & ~3) << 1);
            r.read(styleName(style), u8, postScriptName);
        }
        return base;
    });
    r.group("Name parts", () => {
        r.read("String count", u16);
        r.string("Base name");
        for (let i = 2; i <= count; i++) {
            if (indexes.includes(i)) {
                r.read(`Suffixes ${i}`, bytes(strings[i].length + 1), () =>
                    Array.from(strings[i]).join(", ")
                );
            } else {
                r.string(`String ${i}`);
            }
        }
        return `${count} ${pluralize(count, "string")}`;
    });
    if (encoding) {
        r.seek(start + encoding);
        r.group("Glyph encoding", () => {
            const count = r.read("Glyph count", u16);
            for (let i = 0; i < count; i++) {
                r.group(characterLabel(r.nextByte), () => {
                    r.read("Character", u8, hex);
                    return r.string("PostScript name");
                });
            }
            return `${count} ${pluralize(count, "glyph")}`;
        });
    }
    if (r.remaining) r.alignToWord();
    return base;
}

// MPW Fonts.h, StyleTable.indexes.
const STYLE_COUNT = 48;

// FOND arrays store the last zero-based index, with -1 for empty tables.
function readCount(r: FieldReader, name: string): number {
    return r.read(name, i16, last => String(last + 1)) + 1;
}

function styleName(style: number): string {
    return textStyleNames(style).join(" ") || "Plain";
}

function fontDescription(size: number, style: number): string {
    const points = size ? `${size} pt` : "Default size";
    return [points, ...textStyleNames(style)].join(" · ");
}

// Inside Macintosh: Text, “The Font Family ('FOND') Resource”. Metrics and
// style widths use 4.12 fixed point at 1 pt. Four decimals distinguish each step.
function formatEm(value: number): string {
    const em = value / 4096;
    return `${EM_FORMAT.format(em)} em`;
}

const EM_FORMAT = new Intl.NumberFormat(undefined, {maximumFractionDigits: 4});
// MPW Fonts.h, FamRec followed by FontAssoc and its AsscEntry records.
const FAMILY_RECORD_SIZE = 52;
const ASSOCIATION_SIZE = 6;

// MPW SysTypes.r, 'FOND' Flags Word.
const FONT_FAMILY_FLAGS: Record<number, string> = {
    0x8000: "Fixed-width font",
    0x4000: "Ignore fractional width table",
    0x2000: "Use integer extra widths",
    0x1000: "Ignore fractional-width setting",
    0x0800: "Do not adjust character spacing",
    0x0002: "Has glyph-width table",
    0x0001: "Has image height table",
};

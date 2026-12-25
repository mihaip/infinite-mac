import {bytes, i16, i32, u8, u16, u32} from "@/lib/binary";
import {
    byteCount,
    flags,
    hex,
    reference,
    textStyle,
    yesNo,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";

/** Source: ResEdit 2.1.3, RMAP 'INTL'; layouts are selected by resource ID. */
export function readInternationalFields(
    r: FieldReader,
    resourceId: number
): void {
    switch (resourceId) {
        case 0:
            readInternationalNumberFields(r);
            break;
        case 1:
            readInternationalDateFields(r);
            break;
        default:
            r.read("Data", bytes(r.remaining), byteCount);
    }
}

/** Source: IntlResources.r (formerly SysTypes.r), types 'INTL' (0) and 'itl0'. */
export function readInternationalNumberFields(r: FieldReader): void {
    for (const name of [
        "Decimal separator",
        "Thousands separator",
        "List separator",
    ])
        r.string(name, 1);
    r.string("Currency symbol", 3);
    r.read("Currency format", u8, hex);
    r.read("Date order", u8);
    r.read("Short date format", u8, hex);
    r.string("Date separator", 1);
    r.read("Time cycle", u8);
    r.read("Time format", u8, hex);
    r.string("Morning suffix", 4);
    r.string("Evening suffix", 4);
    r.string("Time separator", 1);
    r.string("Time suffix data", 8);
    r.read("Metric system", u8);
    r.read("Region", u8);
    r.read("Version", u8);
}

/** Source: IntlResources.r, types 'INTL' (1) and 'itl1', including extFormat. */
export function readInternationalDateFields(r: FieldReader): void {
    for (let i = 1; i <= 7; i++) readFixedName(r, `Day ${i}`);
    for (let i = 1; i <= 12; i++) readFixedName(r, `Month ${i}`);
    r.read("Suppress day", u8);
    r.read("Long date order", u8);
    r.read("Day leading zero", u8);
    r.read("Abbreviation length", u8);
    for (let i = 0; i < 5; i++) r.string(`Separator ${i}`, 4);
    r.read("Region", u8);
    r.read("Version", u8);
    const format = r.read("Format marker", u16, hex);
    if (format !== EXTENDED_DATE_FORMAT) {
        if (r.remaining)
            r.read("Date formatting routine", bytes(r.remaining), byteCount);
        return;
    }
    r.read("Extended version", u16, hex);
    r.read("Extended format", u16, hex);
    r.read("Calendar code", i16);
    const tables = [
        "Extra days",
        "Extra months",
        "Abbreviated days",
        "Abbreviated months",
        "Extra separators",
    ].map(name => ({
        name,
        offset: r.read(`${name} offset`, u32, hex),
        length: r.read(`${name} length`, u32),
    }));
    for (const {name, offset, length} of tables) {
        if (!length) continue;
        r.seek(offset);
        r.group(name, () => {
            const count = r.read("String count", u16);
            for (let i = 1; i <= count; i++) r.string(`String ${i}`);
            r.alignToWord();
            return `${count} strings`;
        });
    }
}

/** Source: IntlResources.r, type 'itlb'. */
export function readScriptBundleFields(r: FieldReader): void {
    for (const type of ["itl0", "itl1", "itl2"])
        r.read(type, i16, reference(type));
    r.read("Script flags", u16, flags(SCRIPT_FLAGS));
    r.read("itl4", i16, reference("itl4"));
    r.read("Optional itl5", i16, reference("itl5"));
    r.read("Script language", u16);
    r.read("Number representation", u8);
    r.read("Date representation", u8);
    r.read("Keyboard mapping", i16, reference("KCHR"));
    r.read("Keyboard icon", i16, reference("SICN"));
    r.read("Local record size", u32);
    for (const name of [
        "Monospace",
        "Preferred",
        "Small",
        "System",
        "Application",
        "Help Manager",
    ]) {
        r.group(`${name} font`, () => {
            const family = r.read("Family", i16, reference("FOND"));
            const size = r.read("Size", u16);
            return `FOND ${family} · ${size} point`;
        });
    }
    r.read("Valid styles", u8, textStyle);
    r.read("Alias styles", u8, textStyle);
}

/**
 * Sources: IntlResources.r, type 'itlc'; Inside Macintosh: Text, Script Manager,
 * "Obtaining Information" (smFontForce and smIntlForce).
 * https://dev.os9.ca/techpubs/mac/Text/Text-362.html
 */
export function readInternationalConfigurationFields(r: FieldReader): void {
    r.read("System script", u16);
    r.read("Keyboard cache size", u16);
    r.read("Use system writing system for Roman fonts", u8, yesNo);
    r.read("Use system formatting and sorting rules", u8, yesNo);
    r.read("Old keyboard", u8, hex);
    r.read("General flags", u8, flags(GENERAL_FLAGS));
    r.read("Script icon offset", i16);
    r.read("Script icon side", u8);
    r.read("Reserved icon data", u8, hex);
    r.read("Preferred region", u16);
    r.read("System flags", u16, flags(SYSTEM_FLAGS));
    r.read("Reserved", bytes(32), byteCount);
}

/** Source: IntlResources.r, type 'itlk', RemapItemArray. */
export function readKeyboardRemappingFields(r: FieldReader): void {
    const count = r.read("Entry count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Entry ${i}`, () => {
            const keyboard = r.read("Keyboard type", i16);
            r.read("Old modifiers", u8, hex);
            r.read("Old key code", u8, hex);
            r.read("Modifier mask", u8, hex);
            r.read("Key mask", u8, hex);
            r.read("New modifiers", u8, hex);
            r.read("New key code", u8, hex);
            return `Keyboard ${keyboard}`;
        });
    }
}

/** Source: ResEdit 2.1.3, TMPL 'ITL1'. */
export function readShortDatePreferenceFields(r: FieldReader): void {
    r.read("Use short dates before system", u16, hex);
}

/** Source: ResEdit 2.1.3, TMPL 'CTY#'. */
export function readCityListFields(r: FieldReader): void {
    const last = r.read("City count minus one", i16);
    for (let i = 0; i <= last; i++) {
        r.group(`City ${i + 1}`, () => {
            r.read("Character count", u16);
            r.read("Latitude", u32, hex);
            r.read("Longitude", u32, hex);
            r.read("GMT difference", i32);
            r.read("Reserved", i32);
            const name = r.string("Name");
            r.alignToWord();
            return name;
        });
    }
}

function readFixedName(r: FieldReader, name: string) {
    // Str15 occupies sixteen bytes even when its Pascal string is shorter.
    const end = r.position + 16;
    r.string(name);
    while (r.position < end) r.skipByte();
}

const EXTENDED_DATE_FORMAT = 0xa89f;

// Script.h, smScriptFlags (smsf* bit numbers).
const SCRIPT_FLAGS: Record<number, string> = {
    0x0001: "Intelligent cut and paste",
    0x0002: "Single-byte characters only",
    0x0004: "Has uppercase and lowercase characters",
    0x0008: "Contextual character shapes",
    0x0010: "Do not force font changes",
    0x0020: "Alternate digits at $B0–$B9",
    0x0040: "Initialize automatically",
    0x0080: "Handled by universal extension",
    0x0100: "Synchronize keyboard for unstyled text",
    0x2000: "Contextual letter forms",
    0x4000: "Contextual ligatures",
    0x8000: "Right-to-left text",
};
// Script.h, smGenFlags: itlc stores only the high byte of this long word.
const GENERAL_FLAGS: Record<number, string> = {
    0x80: "Show keyboard icon with only one writing system",
    0x40: "Dual caret for mixed-direction text",
    0x10: "Use associated font metrics",
    0x08: "Disable font and keyboard synchronization",
};
// IntlResources.r, 'itlc' system flags (sets TESysJust).
const SYSTEM_FLAGS: Record<number, string> = {
    0x8000: "Right-to-left text alignment",
};

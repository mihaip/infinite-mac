import {bytes, i16, u8, u16, u32} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    byteCount,
    flags,
    hex,
    reference,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {OSType} from "@/emulator/common/toolbox/fourcc";

/** Source: SysTypes.r, type 'ROv#', typeList. */
export function readROMOverrideFields(r: FieldReader): void {
    r.read("ROM version", u16, hex);
    const last = r.read("Resource count minus one", i16);
    for (let i = 0; i <= last; i++) {
        r.group(`Resource ${i + 1}`, () => {
            const type = r.read("Type", OSType);
            const id = r.read("ID", i16, reference(type));
            return `${type} ${id}`;
        });
    }
}

/** Source: SysTypes.r, type 'scrn', Device and ControlCalls. */
export function readScreenFields(r: FieldReader): void {
    const count = r.read("Display count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Display ${i}`, () => {
            r.read("Slot resource type", u16, hex);
            const slot = r.read("Slot", i16);
            r.read("Device base address", u32, hex);
            r.read("Mode resource ID", i16);
            r.read("Flag mask", u16, flags(SCREEN_FLAGS));
            r.read("Flags", u16, flags(SCREEN_FLAGS));
            r.read("Color table", i16, reference("clut"));
            r.read("Gamma table", i16, reference("gama"));
            r.read("Global rectangle", Rect);
            const controls = r.read("Control call count", u16);
            for (let j = 1; j <= controls; j++) {
                r.group(`Control call ${j}`, () => {
                    const code = r.read("Control code", i16);
                    const length = r.read("Parameter length", u16);
                    r.read("Parameters", bytes(length), byteCount);
                    r.alignToWord();
                    return `Control ${code}`;
                });
            }
            return `Slot ${slot}`;
        });
    }
}

/** Source: OSUtils.r (formerly SysTypes.r), type 'mcky'. */
export function readMouseScalingFields(r: FieldReader): void {
    for (let i = 1; i <= 8; i++) r.read(`Threshold ${i}`, u8);
}

/** Source: PPCToolbox.r (formerly SysTypes.r), type 'ppcc'. */
export function readPPCConfigurationFields(r: FieldReader): void {
    r.read("Name Binding Protocol lookup interval", u8);
    r.read("Name Binding Protocol lookup count", u8);
    r.read("Name Binding Protocol entry lifetime", i16);
    r.read("Name Binding Protocol entry limit", i16);
    r.read("Name Binding Protocol idle time (ticks)", i16);
    r.read("Program-to-program communication port limit", i16);
    r.read("Program-to-program communication idle time (ticks)", i16);
}

/** Source: DatabaseAccess.r (formerly Types.r), type 'qrsc'. */
export function readQueryFields(r: FieldReader): void {
    r.read("Version", u16);
    r.read("Query definition", i16, reference("qdef"));
    r.read("Connection strings", i16, reference("STR#"));
    r.read("Current query", u16);
    const queries = r.read("Query count", u16);
    for (let i = 1; i <= queries; i++)
        r.read(`Query ${i}`, i16, reference("wstr"));
    const resources = r.read("Resource count", u16);
    for (let i = 1; i <= resources; i++) {
        r.group(`Resource ${i}`, () => {
            const type = r.read("Type", OSType);
            const id = r.read("ID", i16, reference(type));
            return `${type} ${id}`;
        });
    }
}

// Quickdraw.h, GDevice.gdFlags (gdDevType through screenActive).
const SCREEN_FLAGS: Record<number, string> = {
    0x0001: "Color display",
    0x0004: "Interlaced display",
    0x0020: "Rounded display corners",
    0x0040: "Has auxiliary menu bar",
    0x0100: "Requires 32-bit addressing",
    0x0400: "Initialized from screen resource",
    0x0800: "Main display",
    0x1000: "All displays initialized",
    0x2000: "Screen device",
    0x4000: "No driver",
    0x8000: "Active display",
};

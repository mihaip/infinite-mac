import {bytes, i16, u8, u16, u32} from "@/lib/binary";
import {
    byteCount,
    bcd,
    flags,
    hex,
    reference,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {OSType} from "@/emulator/common/toolbox/fourcc";
import {formatByteSize} from "@/lib/strings";

/** Source: MacTypes.r (formerly SysTypes.r), type 'vers'. */
export function readVersionFields(r: FieldReader): void {
    r.read("Major version", u8, bcd);
    r.read("Minor and patch version", u8, value => {
        const digits = bcd(value).padStart(2, "0");
        return `${digits[0]}.${digits[1]}`;
    });
    r.read("Release stage", u8, value => RELEASE_STAGES[value] ?? hex(value));
    r.read("Build number", u8);
    r.read("Region code", i16);
    r.string("Short version");
    r.string("Get Info version");
}

/** Source: Processes.r (formerly Types.r), type 'SIZE'. */
export function readApplicationSizeFields(r: FieldReader): void {
    r.read("Flags", u16, flags(APPLICATION_FLAGS));
    r.read("Preferred memory", u32, formatByteSize);
    r.read("Minimum memory", u32, formatByteSize);
}

/** Source: CodeFragments.r, type 'cfrg', memberArray. */
export function readCodeFragmentFields(r: FieldReader): void {
    r.read("Reserved", bytes(8), byteCount);
    r.read("Version", u32);
    r.read("Reserved", bytes(16), byteCount);
    const count = r.read("Member count", u32);
    for (let i = 1; i <= count; i++) {
        r.group(`Member ${i}`, () => {
            const start = r.position;
            r.read("Architecture", OSType);
            r.read("Update level", u32);
            r.read("Current version", u32, hex);
            r.read("Old definition version", u32, hex);
            r.read("Application stack size", u32);
            r.read("Application subfolder ID", i16);
            r.read(
                "Usage",
                u8,
                value => FRAGMENT_USAGES[value] ?? String(value)
            );
            r.read(
                "Location",
                u8,
                value => FRAGMENT_LOCATIONS[value] ?? String(value)
            );
            r.read("Offset", u32, hex);
            r.read("Length", u32);
            r.read("Reserved", bytes(6), byteCount);
            r.read("Extension count", u16);
            const length = r.read("Member size", u16);
            const name = r.string("Name");
            while (r.position % 4) r.skipByte();
            const extra = start + length - r.position;
            if (extra) r.read("Extensions", bytes(extra), byteCount);
            return name;
        });
    }
}

/** Source: ResEdit 2.1.3, TMPL 'APPL' (Desktop application entries). */
export function readDesktopApplicationFields(r: FieldReader): void {
    for (let i = 1; r.remaining; i++) {
        r.group(`Application ${i}`, () => {
            r.read("Creator", OSType);
            r.read("Directory ID", u32);
            const name = r.string("Name");
            r.alignToWord();
            return name;
        });
    }
}

/** Source: ResEdit 2.1.3, TMPL 'SIGN'. */
export function readSignatureFields(r: FieldReader): void {
    r.read("Key word", u32, hex);
    r.read("Bundle", i16, reference("BNDL"));
}

/** Source: Devices.r (formerly SysTypes.r), type 'DRVR'. */
export function readDriverFields(r: FieldReader): void {
    r.read("Flags", u16, flags(DRIVER_FLAGS));
    r.read("Delay", u16);
    r.read("Event mask", u16, flags(EVENT_MASKS));
    r.read("Menu", i16, reference("MENU"));
    for (const entry of ["Open", "Prime", "Control", "Status", "Close"]) {
        r.read(`${entry} offset`, u16, hex);
    }
    r.string("Name");
    if (r.remaining) r.read("Driver code", bytes(r.remaining), byteCount);
}

const RELEASE_STAGES: Record<number, string> = {
    0x20: "Development",
    0x40: "Alpha",
    0x60: "Beta",
    0x80: "Final",
};
const APPLICATION_FLAGS: Record<number, string> = {
    0x4000: "Accept suspend/resume events",
    0x1000: "Can run in background",
    0x0800: "Handles activation on foreground switch",
    0x0400: "Background only",
    0x0200: "Receive front clicks",
    0x0100: "Accept application-died events",
    0x0080: "32-bit compatible",
    0x0040: "High-level-event aware",
    0x0020: "Local and remote high-level events",
    0x0010: "Stationery aware",
    0x0008: "Uses TextEdit services",
    0x0004: "Display Manager aware",
};
// Devices.h, DRVRHeader.drvrFlags (dReadEnableMask through dNeedLockMask).
const DRIVER_FLAGS: Record<number, string> = {
    0x4000: "Lock in memory when opened",
    0x2000: "Needs periodic calls",
    0x1000: "Call before application heap is reinitialized",
    0x0800: "Supports status requests",
    0x0400: "Supports control requests",
    0x0200: "Supports write requests",
    0x0100: "Supports read requests",
};
// Events.h, event masks used by DRVRHeader.drvrEMask.
const EVENT_MASKS: Record<number, string> = {
    0x0002: "Mouse down",
    0x0004: "Mouse up",
    0x0008: "Key down",
    0x0010: "Key up",
    0x0020: "Key repeat",
    0x0040: "Window update",
    0x0080: "Disk inserted",
    0x0100: "Window activation",
    0x0400: "High-level events",
    0x8000: "Operating system events",
};
const FRAGMENT_USAGES: Record<number, string> = {
    0: "Import library",
    1: "Application",
    2: "Drop-in addition",
    3: "Stub library",
    4: "Weak stub library",
};
const FRAGMENT_LOCATIONS: Record<number, string> = {
    0: "Memory",
    1: "Data fork",
    2: "Resource fork",
};

import {bytes, i16, u8, u16, u32} from "@/lib/binary";
import {
    byteCount,
    flags,
    hex,
    reference,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {OSType} from "@/emulator/common/toolbox/fourcc";
import {formatByteSize} from "@/lib/strings";

/** Source: InstallerTypes.r, type 'inbb' (format 0). */
export function readBootBlockAtomFields(r: FieldReader): void {
    r.read("Format version", u16);
    r.read("Flags", u16, flags(BOOT_BLOCK_ATOM_FLAGS));
    const key = r.read("Value key", i16);
    const definition = BOOT_BLOCK_VALUES[key];
    if (key === -1) {
        r.read("Source file", i16, reference("infs"));
        r.read("Update flags", u16, flags(BOOT_BLOCK_UPDATE_FLAGS));
    } else if (definition?.string) {
        readPaddedString(r, definition.label);
    } else {
        r.read(definition?.label ?? "Value", definition?.long ? u32 : u16);
    }
    readPaddedString(r, "Description");
}

/** Source: ResEdit 2.1.3, TMPL 'indm'. */
export function readInstallerMachineFields(r: FieldReader): void {
    r.read("Format version", u16);
    r.read("Flags", u16, hex);
    for (const kind of ["Machine", "Processor", "MMU", "Keyboard"]) {
        const count = r.read(`${kind} count`, u16);
        for (let i = 1; i <= count; i++) r.read(`${kind} ${i}`, i16);
    }
    r.read("Requires FPU", u8);
    r.read("Requires Color QuickDraw", u8);
    r.read("Minimum memory (MB)", u16);
    readResourceList(r, "System resource");
    r.read("System revision", u32, hex);
    r.read("Country code", i16);
    r.read("AppleTalk driver version", u16);
    r.read("Minimum target size (KB)", u32);
    r.read("Maximum target size (KB)", u32);
    r.read("User function", i16, reference("infn"));
    readPaddedString(r, "Description");
    const count = r.read("Package count", u16);
    for (let i = 1; i <= count; i++)
        r.read(`Package ${i}`, i16, reference("inpk"));
}

/** Source: InstallerTypes.r, type 'infa' (format 0). */
export function readFileAtomFields(r: FieldReader): void {
    r.read("Format version", u16);
    r.read("Flags", u16, flags(FILE_ATOM_FLAGS));
    r.read("Target file", i16, reference("infs"));
    r.read("Source file", i16, reference("infs"));
    r.read("File size", u32, formatByteSize);
    readPaddedString(r, "Description");
}

/** Source: InstallerTypes.r, type 'infs'. */
export function readInstallerFileFields(r: FieldReader): void {
    r.read("File type", OSType);
    r.read("Creator", OSType);
    r.read("Creation date", u32);
    r.read("Flags", u16, flags(FILE_SPEC_FLAGS));
    readPaddedString(r, "Path");
}

/** Source: InstallerTypes.r, type 'inpk' (format 0), partsList. */
export function readInstallerPackageFields(r: FieldReader): void {
    r.read("Format version", u16);
    r.read("Flags", u16, flags(PACKAGE_FLAGS));
    r.read("Comment", i16, reference("icmt"));
    r.read("Package size", u32, formatByteSize);
    readPaddedString(r, "Name");
    readResourceList(r, "Part");
}

/** Source: InstallerTypes.r, type 'inra' (format 0). */
export function readResourceAtomFields(r: FieldReader): void {
    r.read("Format version", u16);
    r.read("Flags", u16, flags(RESOURCE_ATOM_FLAGS));
    r.read("Target file", i16, reference("infs"));
    r.read("Source file", i16, reference("infs"));
    const type = r.read("Resource type", OSType);
    r.read("Source resource", i16, reference(type));
    r.read("Target resource", i16, reference(type));
    r.read("Resource size", u32, formatByteSize);
    readPaddedString(r, "Description");
    readPaddedString(r, "Resource name");
}

/** Source: SysTypes.r, type 'insc' (formats 0 and 1), FileSpec and RsrcSpecFlags. */
export function readInstallerScriptFields(r: FieldReader): void {
    const format = r.read("Format", u16);
    r.read("Flags", u16, hex);
    readPaddedString(r, "Name");
    const helpLength = r.read("Help length", u16);
    r.string("Help", helpLength);
    r.alignToWord();
    const files = r.read("File count", u16);
    for (let i = 1; i <= files; i++)
        r.group(`File ${i}`, () => readScriptFile(r));
    const resourceFiles = r.read("Resource file count", u16);
    for (let i = 1; i <= resourceFiles; i++) {
        r.group(`Resource file ${i}`, () => {
            const name = readScriptFile(r);
            const sources = r.read("Source file count", u16);
            for (let j = 1; j <= sources; j++) {
                r.group(`Source file ${j}`, () => {
                    const source = readScriptFile(r);
                    const resources = r.read("Resource count", u16);
                    for (let k = 1; k <= resources; k++) {
                        r.group(`Resource ${k}`, () => readScriptResource(r));
                    }
                    return source;
                });
            }
            return name;
        });
    }
    if (format === 1) {
        r.read("Boot block version", u16);
        r.read("Open files", u16);
        r.read("Events", u16);
        r.read("128K system heap", u32, formatByteSize);
        r.read("256K system heap", u32, formatByteSize);
        r.read("512K system heap", u32, formatByteSize);
    } else if (r.remaining) {
        r.read("Disk blocks", bytes(r.remaining), byteCount);
    }
}

/** Source: InstallerTypes.r, type 'icmt'. */
export function readInstallerCommentFields(r: FieldReader): void {
    r.read("Release date", u32);
    r.read("Version", u32, hex);
    r.read("Icon", i16, reference("ICON"));
    readPaddedString(r, "Comment");
}

function readPaddedString(r: FieldReader, name: string): string {
    const text = r.string(name);
    r.alignToWord();
    return text;
}

function readResourceList(r: FieldReader, name: string) {
    const count = r.read(`${name} count`, u16);
    for (let i = 1; i <= count; i++) {
        r.group(`${name} ${i}`, () => {
            const type = r.read("Type", OSType);
            const id = r.read("ID", i16, reference(type));
            return `${type} ${id}`;
        });
    }
}

function readScriptFile(r: FieldReader): string {
    r.read("Flags", u16, flags(SCRIPT_FILE_FLAGS));
    r.read("File type", OSType);
    r.read("Creator", OSType);
    r.read("Creation date", u32);
    r.read("Handle", u32, hex);
    r.read("Deleted size", u32, formatByteSize);
    r.read("Added size", u32, formatByteSize);
    return readPaddedString(r, "Filename");
}

function readScriptResource(r: FieldReader): string {
    r.read("Flags", u16, flags(SCRIPT_RESOURCE_FLAGS));
    const type = r.read("Type", OSType);
    r.read("Source ID", i16, reference(type));
    const id = r.read("Target ID", i16, reference(type));
    r.read("CRC/version", u16, hex);
    r.read("Reserved", bytes(6), byteCount);
    r.read("Deleted size", u32, formatByteSize);
    r.read("Added size", u32, formatByteSize);
    readPaddedString(r, "Name");
    r.read("Previous CRCs", u16, hex);
    return `${type} ${id}`;
}

const BOOT_BLOCK_VALUES: Record<
    number,
    {label: string; long?: boolean; string?: boolean}
> = {
    1: {label: "ID"},
    2: {label: "Entry", long: true},
    3: {label: "Version"},
    4: {label: "Page flags"},
    5: {label: "System filename", string: true},
    6: {label: "Shell filename", string: true},
    7: {label: "Debugger 1 filename", string: true},
    8: {label: "Debugger 2 filename", string: true},
    9: {label: "Screen filename", string: true},
    10: {label: "Hello filename", string: true},
    11: {label: "Scrap filename", string: true},
    12: {label: "File control blocks"},
    13: {label: "Events"},
    14: {label: "128K system heap", long: true},
    15: {label: "256K system heap", long: true},
    16: {label: "512K system heap", long: true},
    18: {label: "System heap extra", long: true},
    19: {label: "System heap fraction", long: true},
};

// InstallerTypes.r, bootBlockAtomFlags and BootBlockUpdateFlags.
const BOOT_BLOCK_ATOM_FLAGS: Record<number, string> = {
    0x0002: "Change when installing",
    0x0001: "Change when removing",
};
const BOOT_BLOCK_UPDATE_FLAGS: Record<number, string> = {
    0x0100: "Preserve system filename",
    0x0080: "Preserve shell filename",
    0x0040: "Preserve debugger 1 filename",
    0x0020: "Preserve debugger 2 filename",
    0x0010: "Preserve screen filename",
    0x0008: "Preserve startup filename",
    0x0004: "Preserve clipboard filename",
    0x0002: "Keep larger file control block count",
    0x0001: "Keep larger event count",
};
// InstallerTypes.r, opcodeFlags shared by fileAtomFlags and resourceAtomFlags.
const OPCODE_FLAGS: Record<number, string> = {
    0x8000: "Delete when removing",
    0x4000: "Delete target before copying",
    0x2000: "Copy to destination",
};
const FILE_ATOM_FLAGS: Record<number, string> = {
    ...OPCODE_FLAGS,
    0x0010: "Keep newer versions",
    0x0008: "Keep existing file",
    0x0004: "Update existing files only",
    0x0002: "Apply to resource fork",
    0x0001: "Apply to data fork",
};
const RESOURCE_ATOM_FLAGS: Record<number, string> = {
    ...OPCODE_FLAGS,
    0x0040: "Require target file",
    0x0020: "Keep existing resource",
    0x0010: "Update existing resources only",
    0x0008: "Ignore resource protection",
    0x0004: "Source resource may be absent",
    0x0002: "Find resource by ID",
    0x0001: "Resource name must match",
};
// InstallerTypes.r, fileSpecFlags and packageFlags.
const FILE_SPEC_FLAGS: Record<number, string> = {
    0x8000: "Search for target file",
    0x4000: "File type and creator must match",
};
const PACKAGE_FLAGS: Record<number, string> = {
    0x8000: "Show in custom installation",
    0x4000: "Can be removed",
    0x2000: "Do not require restart",
};
// SysTypes.r, CommFlags, FileSpecFlags, and RsrcSpecFlags for 'insc'.
// These are a different layout from the later InstallerTypes.r atom flags.
const SCRIPT_COMMON_FLAGS: Record<number, string> = {
    ...OPCODE_FLAGS,
    0x0200: "Keep existing target",
    0x0080: "File type and creator need not match",
    0x0040: "Update existing targets only",
};
const SCRIPT_FILE_FLAGS: Record<number, string> = {
    ...SCRIPT_COMMON_FLAGS,
    0x0020: "Apply to resource fork",
    0x0010: "Apply to data fork",
    0x0008: "File may be absent",
    0x0004: "Creation date must match",
    0x0002: "File type and creator must match",
};
const SCRIPT_RESOURCE_FLAGS: Record<number, string> = {
    ...SCRIPT_COMMON_FLAGS,
    0x0010: "Ignore resource protection",
    0x0008: "Resource may be absent",
    0x0002: "Find resource by ID",
};

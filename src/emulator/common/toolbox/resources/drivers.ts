import {
    BinaryReader,
    type BinaryType,
    bytes,
    i16,
    u16,
    u32,
} from "@/lib/binary";
import {
    byteCount,
    FieldReader,
    flags,
    hex,
    reference,
} from "@/emulator/common/toolbox/resources/fields";
import {bytesToHexText, formatByteSize} from "@/lib/strings";

/** Some DRVR resources contain compressed data or loaders without a driver header. */
export function hasDriverCode(data: Uint8Array): boolean {
    return hasDriverHeader(data, 0) || findDriverWrapper(data) !== undefined;
}

export function driverSegment(data: Uint8Array): {
    offset: number;
    data: Uint8Array;
    entryPoints: Map<number, string[]>;
} {
    const reader = new FieldReader(data);
    const entryPoints = readDriverHeader(reader);
    const offset = reader.position;
    return {offset, data: data.subarray(offset), entryPoints};
}

/** Source: Devices.r (formerly SysTypes.r), type 'DRVR'. */
export function readDriverFields(r: FieldReader): void {
    readDriverHeader(r);
    if (r.remaining) {
        r.read("Driver code", bytes(r.remaining), byteCount);
    }
}

// Devices.h, DRVRHeader. Inside Macintosh: Devices, figure 1-9 and listing 1-7.
const DRIVER_ROUTINES = ["Open", "Prime", "Control", "Status", "Close"];
const DRIVER_TABLE_OFFSET = 8;
const DRIVER_NAME_OFFSET =
    DRIVER_TABLE_OFFSET + DRIVER_ROUTINES.length * u16.byteLength;

function hasDriverHeader(data: Uint8Array, start: number): boolean {
    const length = data.length - start;
    if (length < DRIVER_NAME_OFFSET) return false;

    const reader = new BinaryReader(data).at(start + DRIVER_TABLE_OFFSET);
    // Inside Macintosh: Devices, “Writing Open and Close Routines” (p. 1-31).
    for (const routine of DRIVER_ROUTINES) {
        const offset = reader.u16();
        // Open and Close are mandatory, others are optional, which may be
        // indicated via a 0 offset.
        if (!offset && routine !== "Open" && routine !== "Close") {
            continue;
        }
        if (!isRoutineOffset(offset, length)) {
            return false;
        }
    }
    return true;
}

/** A header-relative offset must leave room for at least one opcode word. */
function isRoutineOffset(offset: number, driverLength: number): boolean {
    return (
        offset >= DRIVER_NAME_OFFSET &&
        offset % 2 === 0 &&
        offset + u16.byteLength <= driverLength
    );
}

function readDriverHeader(r: FieldReader): Map<number, string[]> {
    const entryPoints = new Map<number, string[]>();
    function addEntryPoint(offset: number, name: string) {
        // Unused routines can share a return stub.
        const names = entryPoints.get(offset) ?? [];
        names.push(name);
        entryPoints.set(offset, names);
    }

    const wrapper = findDriverWrapper(r.peek(bytes(r.remaining)));
    if (wrapper) {
        r.group("Driver wrapper", () => {
            for (const field of wrapper.fields) {
                if ("unknown" in field) {
                    r.read("Unknown", field.type, bytesToHexText);
                } else if (field.type === INIT_BRANCH) {
                    const target = r.read(
                        field.name,
                        INIT_BRANCH,
                        value => `BRA.W ${hex(value)}`
                    );
                    addEntryPoint(target, field.name);
                } else {
                    r.read(field.name, field.type, field.format ?? hex);
                }
            }
            return wrapper.name;
        });
    }

    const start = r.position;
    r.read("Flags", u16, flags(DRIVER_FLAGS));
    r.read("Delay", u16);
    r.read("Event mask", u16, flags(EVENT_MASKS));
    r.read("Menu", i16, reference("MENU"));

    // Routine offsets are relative to the embedded header. Show the resource
    // address alongside each offset so it can be found in the preview.
    for (const routine of DRIVER_ROUTINES) {
        const offset = r.read(`${routine} offset`, u16, value => {
            if (!start || !value) return hex(value);
            return `${hex(value)} → ${hex(start + value)}`;
        });
        if (offset) addEntryPoint(start + offset, routine);
    }

    // Early desk accessories can omit the Pascal name entirely. Never
    // consume a name that would overlap an entry point.
    const firstEntry = Math.min(...entryPoints.keys());
    if (r.remaining && r.position + 1 + r.nextByte <= firstEntry) {
        r.string("Name");
        if (r.remaining) r.alignToWord();
    }
    return entryPoints;
}

type DriverWrapper = {
    name: string;
    fields: WrapperField[];
};

type WrapperField =
    | {unknown: true; type: BinaryType<Uint8Array>}
    | {
          name: string;
          type: BinaryType<number>;
          expected?: number;
          format?: (value: number) => string;
      };

// A BRA.W displacement is relative to the word after the opcode.
// Zero means this isn't a branch to a routine in the driver body.
const BRA_WORD_OPCODE = 0x6000;
const INIT_BRANCH: BinaryType<number> = {
    byteLength: u16.byteLength + i16.byteLength,
    read(reader) {
        const opcode = reader.u16();
        const pc = reader.position;
        const displacement = reader.i16();
        return opcode === BRA_WORD_OPCODE ? pc + displacement : 0;
    },
};

// Inside Macintosh: Devices, “Writing a SCSI Device Driver”. The original
// initialization entry is at byte 0, the SCSI Manager 4.3 entry at byte 8.
// The metadata layouts below are inferred from the listed resources.
// .AppleCD stores the size and checksum of the embedded driver (TN DV12's
// checksum algorithm). .ATADisk leaves both fields zero.
const DRIVER_SIZE_AND_CHECKSUM: WrapperField[] = [
    {name: "Driver size", type: u32, format: formatByteSize},
    {name: "Checksum", type: u32},
];
const APPLE_DRIVER_METADATA: WrapperField[] = [
    {name: "Signature", type: u16, expected: 0x2324},
    {unknown: true, type: bytes(8)},
    ...DRIVER_SIZE_AND_CHECKSUM,
];

const DRIVER_WRAPPERS: DriverWrapper[] = [
    // Mac OS 8.0, Apple CD-ROM, DRVR 32 (.AppleCD).
    {
        name: "Dual entry",
        fields: [
            {name: "Init", type: INIT_BRANCH},
            {unknown: true, type: bytes(4)},
            {name: "Init43", type: INIT_BRANCH},
            ...APPLE_DRIVER_METADATA,
        ],
    },
    // System 7.1, Apple CD-ROM, DRVR 32 (.AppleCD).
    {
        name: "Single entry",
        fields: [{name: "Init", type: INIT_BRANCH}, ...APPLE_DRIVER_METADATA],
    },
    // Mac OS 7.6, Apple CD-ROM, DRVR 33 (.AppleCD).
    {
        name: "ATAPI",
        fields: [
            {name: "Signature", type: u32, expected: 0x00850f00},
            {name: "Unknown", type: u32, expected: 0x00004e71},
            {name: "Init", type: INIT_BRANCH},
            ...DRIVER_SIZE_AND_CHECKSUM,
        ],
    },
    // Default Folder 3.1.5 Installer, DRVR 1001 (.Public Image Driver).
    // Check last since both Apple SCSI wrappers also start with BRA.W.
    {name: "Branch only", fields: [{name: "Init", type: INIT_BRANCH}]},
];

function findDriverWrapper(data: Uint8Array): DriverWrapper | undefined {
    return DRIVER_WRAPPERS.find(({fields}) => {
        const headerOffset = fields.reduce(
            (size, field) => size + field.type.byteLength,
            0
        );
        if (!hasDriverHeader(data, headerOffset)) {
            return false;
        }

        const reader = new BinaryReader(data);
        for (const field of fields) {
            if ("unknown" in field) {
                reader.read(field.type);
                continue;
            }

            const value = reader.read(field.type);
            if (field.expected !== undefined && value !== field.expected) {
                return false;
            }
            if (
                field.type === INIT_BRANCH &&
                !isRoutineOffset(
                    value - headerOffset,
                    data.length - headerOffset
                )
            ) {
                return false;
            }
        }
        return true;
    });
}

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

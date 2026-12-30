import {BinaryReader, bytes, i16, i32, u16, u32} from "@/lib/binary";
import {
    byteCount,
    hex,
    reference,
    FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {formatByteSize} from "@/lib/strings";

/**
 * Classic 68K application jump tables and segment headers.
 * Source: Mac OS Runtime Architectures for System 7 Through Mac OS 9,
 * chapter 10, figures 10-3–10-6 and 10-10–10-11 (pp. 10-9–10-12, 10-23–10-25).
 * https://developer.apple.com/library/archive/documentation/mac/pdf/MacOS_RT_Architectures.pdf
 */
export function readCodeFields(r: FieldReader, resourceId: number): void {
    if (resourceId === 0) {
        readCodeZero(r);
    } else {
        readSegment(r);
    }
}

/** A nonzero CODE segment, excluding its header and relocation tables. */
export function codeSegment(data: Uint8Array): {
    offset: number;
    data: Uint8Array;
} {
    // TODO: Separate segment parsing from field formatting so the preview
    // can reuse the layout without building and discarding Structure fields.
    return readSegment(new FieldReader(data));
}

/** Standalone code starts at byte zero, even for resource ID zero. */
export const STANDALONE_CODE_TYPES = [
    "CDEF",
    "FKEY",
    "INIT",
    "LDEF",
    "MBDF",
    "MDEF",
    "ROvr",
    "SERD",
    "SMOD",
    "WDEF",
    "XCMD",
    "XFCN",
    "cdev",
    "osax",
    "sift",
    "snth",
];

/** Exclude Mixed Mode routine descriptors and PEF containers from 68K previews. */
export function isClassic68KCode(data: Uint8Array): boolean {
    if (data.length < u16.byteLength) return false;
    if (new BinaryReader(data).u16() === MIXED_MODE_MAGIC) return false;

    return !PEF_SIGNATURE.every((byte, index) => data[index] === byte);
}

function readCodeZero(r: FieldReader): void {
    r.read("Memory above A5", u32, formatByteSize);
    r.read("Memory below A5", u32, formatByteSize);
    const size = r.read("Jump table size", u32, formatByteSize);
    r.read("Jump table offset from A5", i32);
    let far = false;
    for (let i = 0; i < size / JUMP_TABLE_ENTRY_SIZE; i++) {
        if (r.peek(u32) === FAR_JUMP_TABLE_MARKER) {
            r.group("Far jump table marker", () => {
                r.read("Reserved", u16, hex);
                r.read("Version", u16, hex);
                r.read("Reserved", u32, hex);
                return "Far model";
            });
            // The bootstrap entry is near; the marker changes subsequent entries.
            far = true;
        } else {
            r.group(`Jump table entry ${i + 1}`, () =>
                readJumpTableEntry(r, far)
            );
        }
    }
}

function readJumpTableEntry(r: FieldReader, far: boolean): string {
    // Loaded entries have the same layout in both models.
    if ((r.peek(u32) & 0xffff) === JMP_ABSOLUTE_LONG) {
        const segment = r.read("Segment", i16, reference("CODE"));
        r.read("Jump instruction", u16, hex);
        const address = r.read("Routine address", u32, hex);
        return `CODE ${segment} · ${hex(address)} (loaded)`;
    }
    let segment: number;
    let offset: number;
    if (far) {
        segment = r.read("Segment", i16, reference("CODE"));
        r.read("LoadSeg trap", u16, hex);
        offset = r.read("Routine offset", u32, hex);
    } else {
        offset = r.read("Routine offset", u16, hex);
        r.read("Load instruction", u16, hex);
        segment = r.read("Segment", i16, reference("CODE"));
        r.read("LoadSeg trap", u16, hex);
    }
    return `CODE ${segment} · ${hex(offset)}`;
}

function readSegment(r: FieldReader) {
    if (r.peek(u16) !== FAR_MODEL_MARKER) {
        r.read("Jump table offset", u16, hex);
        r.read("Jump table entry count", u16);
        return readMachineCode(r, r.remaining);
    }

    r.read("Far segment marker", u16, hex);
    r.read("Reserved", u16, hex);
    r.read("Near jump table offset from A5", i32);
    r.read("Near jump table entry count", u32);
    r.read("Far jump table offset from A5", i32);
    r.read("Far jump table entry count", u32);
    const a5Relocations = r.read("A5 relocation offset", u32, hex);
    r.read("Current A5 address", u32, hex);
    const segmentRelocations = r.read("Segment relocation offset", u32, hex);
    r.read("Segment load address", u32, hex);
    r.read("Reserved", u32, hex);

    const end = r.position + r.remaining;
    const codeEnd = a5Relocations || segmentRelocations || end;
    const code = readMachineCode(r, codeEnd - r.position);
    if (a5Relocations) {
        r.seek(a5Relocations);
        r.read(
            "A5-relative relocations",
            bytes((segmentRelocations || end) - a5Relocations),
            byteCount
        );
    }
    if (segmentRelocations) {
        r.seek(segmentRelocations);
        r.read("Segment-relative relocations", bytes(r.remaining), byteCount);
    }
    return code;
}

function readMachineCode(r: FieldReader, length: number) {
    const offset = r.position;
    if (length < 0 || length > r.remaining) {
        throw new Error("Invalid CODE segment relocation offset");
    }
    const data = length
        ? r.read("Machine code", bytes(length), byteCount)
        : new Uint8Array();
    return {offset, data};
}

// Mac OS Runtime Architectures, figures 7-1 and 7-2 (Traps.h, _MixedModeMagic)
// and listing 8-1 (PEFContainerHeader.tag1 and tag2).
const MIXED_MODE_MAGIC = 0xaafe;
const PEF_SIGNATURE = new TextEncoder().encode("Joy!peff");

const JUMP_TABLE_ENTRY_SIZE = 8;
const FAR_MODEL_MARKER = 0xffff;
const FAR_JUMP_TABLE_MARKER = 0x0000ffff;
const JMP_ABSOLUTE_LONG = 0x4ef9;

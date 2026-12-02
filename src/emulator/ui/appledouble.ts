import {fixArchiveFinderInfo} from "@/emulator/common/toolbox/finder";
import {BinaryReader, struct, bytes, u16, u32} from "@/lib/binary";

const APPLEDOUBLE_MAGIC = 0x00051607;
const APPLEDOUBLE_VERSION = 0x00020000;

const RESOURCE_FORK_ID = 2;
const METADATA_ID = 9;

export function parseAppleDouble(
    buffer: ArrayBuffer,
    name: string
): {
    resourceFork?: Blob;
    metadata?: Blob;
} {
    const reader = new BinaryReader(new Uint8Array(buffer));
    const {magic, version, entryCount} = reader.read(AppleDoubleHeader);
    if (magic !== APPLEDOUBLE_MAGIC) {
        throw new Error(`Invalid AppleDouble magic ${magic.toString(16)}`);
    }
    if (version !== APPLEDOUBLE_VERSION) {
        throw new Error(`Invalid AppleDouble version ${version.toString(16)}`);
    }

    let resourceFork;
    let metadata;
    for (let i = 0; i < entryCount; i++) {
        const {id, offset, length} = reader.read(AppleDoubleEntry);
        switch (id) {
            case RESOURCE_FORK_ID:
                resourceFork = new Blob([
                    buffer.slice(offset, offset + length),
                ]);
                break;
            case METADATA_ID: {
                const metadataBuffer = buffer.slice(offset, offset + length);
                fixArchiveFinderInfo(metadataBuffer);
                metadata = new Blob([metadataBuffer]);
                break;
            }
            default:
                console.log(
                    `Ignoring unexpected entry ID ${id} found in ${name}`
                );
        }
    }

    return {resourceFork, metadata};
}

export function buildAppleDouble(
    metadata?: Uint8Array,
    resourceFork?: Uint8Array
): Uint8Array | undefined {
    const entries: {id: number; data: Uint8Array}[] = [];
    if (metadata?.length) {
        // Pad Finder Info to 32 bytes if shorter (FInfo/DInfo is 16 bytes).
        let data = metadata;
        if (metadata.byteLength < 32) {
            const padded = new Uint8Array(32);
            padded.set(metadata, 0);
            data = padded;
        }
        entries.push({id: METADATA_ID, data});
    }
    if (resourceFork?.length) {
        entries.push({id: RESOURCE_FORK_ID, data: resourceFork});
    }
    if (!entries.length) {
        return undefined;
    }

    const tocSize = entries.length * AppleDoubleEntry.byteLength;
    const dataOffset = AppleDoubleHeader.byteLength + tocSize;
    const totalSize =
        dataOffset + entries.reduce((s, e) => s + e.data.length, 0);

    const buffer = new ArrayBuffer(totalSize);
    const view = new DataView(buffer);
    const out = new Uint8Array(buffer);

    // Magic and version
    view.setUint32(0, APPLEDOUBLE_MAGIC);
    view.setUint32(4, APPLEDOUBLE_VERSION);
    // 16 bytes of filler (zeros) at 8..23
    // Entry count
    view.setUint16(24, entries.length);

    // Write TOC and payloads
    let tocCursor = AppleDoubleHeader.byteLength;
    let payloadCursor = dataOffset;
    for (const {id, data} of entries) {
        view.setUint32(tocCursor + 0, id);
        view.setUint32(tocCursor + 4, payloadCursor);
        view.setUint32(tocCursor + 8, data.length);
        out.set(data, payloadCursor);
        tocCursor += AppleDoubleEntry.byteLength;
        payloadCursor += data.length;
    }

    return new Uint8Array(buffer);
}

const AppleDoubleHeader = struct({
    magic: u32,
    version: u32,
    filler: bytes(16),
    entryCount: u16,
});

const AppleDoubleEntry = struct({id: u32, offset: u32, length: u32});

import {type MacMemoryReader} from "@/emulator/common/toolbox/memory";
import {LowMem} from "@/emulator/common/toolbox/lowmem";
import {fourCCToString} from "@/emulator/common/toolbox/fourcc";
import {struct, i16, u16, u32} from "@/lib/binary";

/**
 * Read the resource ID and name offset from Apple's ReferenceEntry.
 * @see {@link https://developer.apple.com/library/archive/documentation/mac/pdf/MoreMacintoshToolbox.pdf#page=154 | Figure 1-16 (page 1-124)}
 */
function readResourceReferenceEntry(
    memory: MacMemoryReader,
    referenceEntryAddress: number
): ResourceReferenceEntry {
    const address = memory.normalize(referenceEntryAddress);
    if (!address) {
        throw new Error("Invalid resource reference entry address");
    }
    const entry = memory.read(address, ReferenceEntry);
    return {
        address,
        id: entry.rID,
        nameOffset: entry.rNameOffset,
    };
}

/**
 * Resolve a reference's map, type, ID, file reference number, and name,
 * without reading other resources' payloads.
 */
export function readResourceMetadata(
    memory: MacMemoryReader,
    referenceEntryAddress: number
): ResourceMetadata | undefined {
    const referenceEntry = readResourceReferenceEntry(
        memory,
        referenceEntryAddress
    );
    let map = memory.pointer(LowMem.TopMapHndl);
    const visited = new Set<number>();
    while (map) {
        if (visited.has(map) || visited.size >= RESOURCE_MAP_CHAIN_LIMIT) {
            throw new Error("Invalid resource map chain");
        }
        visited.add(map);
        const block = memory.handle(map);
        if (
            !block ||
            block.size < RESOURCE_MAP_HEADER_SIZE + RESOURCE_TYPE_COUNT_SIZE
        ) {
            throw new Error("Invalid resource map");
        }
        const base = block.address;
        const mapMemory = memory.subarray(base, base + block.size);
        const mapHeader = readResourceMapHeader(mapMemory, 0);
        if (
            referenceEntry.address < base ||
            referenceEntry.address + ReferenceEntry.byteLength >
                base + block.size
        ) {
            map = mapHeader.nextMapHandle;
            continue;
        }
        const typeBase = mapHeader.typeListOffset;
        const count = (mapMemory.u16(typeBase) + 1) & RESOURCE_COUNT_MASK;
        const typeEntries = mapMemory.subarray(
            typeBase + RESOURCE_TYPE_COUNT_SIZE,
            typeBase + RESOURCE_TYPE_COUNT_SIZE + count * TypeEntry.byteLength
        );
        for (let index = 0; index < count; index++) {
            const typeEntry = readResourceTypeEntry(
                typeEntries,
                index * TypeEntry.byteLength
            );
            const referenceListOffset =
                typeBase + typeEntry.referenceListOffset;
            const referenceListSize =
                typeEntry.resourceCount * ReferenceEntry.byteLength;
            const referenceOffset =
                referenceEntry.address - base - referenceListOffset;
            if (
                referenceOffset % ReferenceEntry.byteLength !== 0 ||
                referenceOffset < 0 ||
                referenceOffset + ReferenceEntry.byteLength > referenceListSize
            ) {
                continue;
            }
            let name: string | undefined;
            try {
                if (referenceEntry.nameOffset !== NO_RESOURCE_NAME) {
                    const offset =
                        mapHeader.nameListOffset + referenceEntry.nameOffset;
                    name = mapMemory.pstring(offset) || undefined;
                }
            } catch (error) {
                // Preserve other metadata even if the resource name is corrupt.
                console.warn(
                    "Could not read resource name",
                    {
                        type: typeEntry.type,
                        id: referenceEntry.id,
                        referenceEntryAddress: referenceEntry.address,
                    },
                    error
                );
            }
            return {
                mapHandle: map,
                type: typeEntry.type,
                id: referenceEntry.id,
                fileRefNum: mapHeader.fileRefNum,
                name,
            };
        }
        return undefined;
    }
    return undefined;
}

type ResourceReferenceEntry = {
    address: number;
    id: number;
    nameOffset: number;
};

export type ResourceMetadata = {
    mapHandle: number;
    type: string;
    id: number;
    fileRefNum: number;
    name?: string;
};

const RESOURCE_MAP_CHAIN_LIMIT = 1024;
const RESOURCE_MAP_HEADER_SIZE = 28;
const RESOURCE_TYPE_COUNT_SIZE = 2;
const RESOURCE_COUNT_MASK = 0xffff;
const NO_RESOURCE_NAME = 0xffff;

// Layouts and field names from Apple's ResourceMgrPriv.h.
const ReferenceEntry = struct({
    rID: i16,
    rNameOffset: u16,
    rAttrData: u32,
    rHandle: u32,
});

const TypeEntry = struct({tType: u32, tCount: u16, tOffset: u16});

enum ResourceMapHeaderFields {
    mNext = 16,
    mRefNum = 20,
    mTypes = 24,
    mNames = 26,
}

type ResourceMapHeader = {
    nextMapHandle: number;
    fileRefNum: number;
    typeListOffset: number;
    nameListOffset: number;
};

/**
 * Read the fields used by capture from Apple's ResourceMapHeader.
 * @see {@link https://developer.apple.com/library/archive/documentation/mac/pdf/MoreMacintoshToolbox.pdf#page=153 | Figure 1-14 (page 1-123)}
 */
function readResourceMapHeader(
    memory: MacMemoryReader,
    address: number
): ResourceMapHeader {
    const header = memory.subarray(address, address + RESOURCE_MAP_HEADER_SIZE);
    return {
        nextMapHandle: header.pointer(ResourceMapHeaderFields.mNext),
        fileRefNum: header.i16(ResourceMapHeaderFields.mRefNum),
        typeListOffset: header.u16(ResourceMapHeaderFields.mTypes),
        nameListOffset: header.u16(ResourceMapHeaderFields.mNames),
    };
}

type ResourceTypeEntry = {
    type: string;
    resourceCount: number;
    referenceListOffset: number;
};

/**
 * Read Apple's TypeEntry, converting its count-minus-one to a resource count.
 * @see {@link https://developer.apple.com/library/archive/documentation/mac/pdf/MoreMacintoshToolbox.pdf#page=153 | Figure 1-15 (page 1-123)}
 */
function readResourceTypeEntry(
    memory: MacMemoryReader,
    address: number
): ResourceTypeEntry {
    const entry = memory.read(address, TypeEntry);
    return {
        type: fourCCToString(entry.tType),
        resourceCount: (entry.tCount + 1) & RESOURCE_COUNT_MASK,
        referenceListOffset: entry.tOffset,
    };
}

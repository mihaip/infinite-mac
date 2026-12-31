import {lowerBound} from "@/lib/arrays";

export type Disassembly = {
    /** Number of decoded instructions and data directives. */
    length: number;
    /** Read a zero-based row synchronously, decoding it if needed. */
    rowAt(index: number): DisassemblyRow;
    /** Index of the row starting at this resource offset, or -1 if none does. */
    rowIndexAt(offset: number): number;
    /** Sorted, distinct row indices targeted by direct branches. */
    branchTargetRows: Readonly<Uint32Array>;
    /** Routine names from the resource header, grouped by resource offset. */
    entryPoints: ReadonlyMap<number, readonly string[]>;
    /** Resource offsets of direct branches to this address, in source order. */
    referencesTo(offset: number): readonly number[];
    /** Only destinations at row boundaries in this segment are indexed. */
    isBranchTarget(offset: number): boolean;
};

/** Matches the JSON serialized from Rust's `Row` in `snow/frontend_im/src/disasm.rs`. */
export type DisassemblyRow = {
    offset: number;
    length: number;
    /** Absent for DC.W and DC.B rows representing undecodable data. */
    opcode?: number;
    mnemonic: string;
    operands: string;
    /** Destination of a direct PC-relative branch, in the same coordinates as offset. */
    target?: number;
    /** Known Macintosh trap, with the assembly macro's leading underscore omitted. */
    trap?: {name: string; kind: "toolbox" | "os"};
};

/** Preload the standalone module, sharing initialization with on-demand calls. */
export function initializeDisassembler(): Promise<void> {
    return (initialization ??= loadDisassemblerModule());
}

export type DisassemblyInput = {
    data: Uint8Array;
    offset: number;
    /** Known instruction boundaries, in the same coordinates as offset. */
    entryPoints?: ReadonlyMap<number, readonly string[]>;
};

/**
 * Decode 68K instructions using `offset` as the address of the first byte.
 * Rows are available synchronously once Wasm is ready. Keep the input
 * unchanged while using the result because rows may be decoded on demand.
 */
export function disassemble68k(
    input: DisassemblyInput,
    signal?: AbortSignal
): Disassembly | Promise<Disassembly> {
    function run(): Disassembly {
        signal?.throwIfAborted();
        return createDisassembly(wasmModule!, input);
    }
    return wasmModule ? run() : initializeDisassembler().then(run);
}

function createDisassembly(
    module: DisassemblerModule,
    {data, offset, entryPoints = new Map()}: DisassemblyInput
): Disassembly {
    const entryPointOffsets = Array.from(entryPoints.keys()).sort(
        (a, b) => a - b
    );
    const {
        pageOffsets,
        firstPage,
        targets,
        sources,
        rowCount,
        branchTargetRows,
    } = indexDisassembly(module, data, offset, entryPointOffsets);

    // Cache the last few decoded pages for short scrolls back and forth.
    const pageCache = new Map([[0, firstPage]]);
    function rowsForPage(page: number) {
        const cached = pageCache.get(page);
        if (cached) return cached;

        // Page offsets are relative to the input. Restore its origin for
        // the displayed addresses and PC-relative branch targets.
        const start = pageOffsets[page];
        const bytes = data.subarray(start, pageOffsets[page + 1]);
        const rows = copyToWasmAndDecode(
            module,
            bytes,
            offset + start,
            entryPointOffsets
        );

        if (pageCache.size === MAX_CACHED_PAGES) {
            // Map iterates in insertion order, so this evicts the oldest page.
            pageCache.delete(pageCache.keys().next().value!);
        }
        pageCache.set(page, rows);
        return rows;
    }

    return {
        length: rowCount,
        branchTargetRows,
        entryPoints,
        rowAt(index) {
            const page = Math.floor(index / ROWS_PER_PAGE);
            return rowsForPage(page)[index % ROWS_PER_PAGE];
        },
        rowIndexAt(address) {
            // Search page boundaries first so a jump decodes at most one page.
            const relative = address - offset;
            const next = lowerBound(pageOffsets, relative);
            if (pageOffsets[next] === relative) {
                return next * ROWS_PER_PAGE;
            }
            if (next === 0) return -1;

            const page = next - 1;
            const index = rowsForPage(page).findIndex(
                row => row.offset === address
            );
            return index < 0 ? -1 : page * ROWS_PER_PAGE + index;
        },
        isBranchTarget(address) {
            const target = address - offset;
            return targets[lowerBound(targets, target)] === target;
        },
        referencesTo(address) {
            const target = address - offset;
            const first = lowerBound(targets, target);
            const references: number[] = [];
            for (
                let i = first;
                i < targets.length && targets[i] === target;
                i++
            ) {
                references.push(offset + sources[i]);
            }
            return references;
        },
    };
}

type DisassemblyIndex = {
    rowCount: number;
    pageOffsets: Uint32Array;
    branchTargetRows: Uint32Array;
    targets: Uint32Array;
    sources: Uint32Array;
    firstPage: DisassemblyRow[];
};

function indexDisassembly(
    module: DisassemblerModule,
    data: Uint8Array,
    offset: number,
    entryPointOffsets: number[]
): DisassemblyIndex {
    const input = copyInput(module, data, offset, entryPointOffsets);
    let indexPtr = 0;
    try {
        indexPtr = module._index_disassembly(
            input.dataPtr,
            data.length,
            ROWS_PER_PAGE,
            input.entryPointsPtr,
            input.entryPointCount
        );

        // Match index_disassembly in snow/frontend_im/src/disasm.rs. Copy
        // each array before decoding can grow Wasm memory.
        const index = new Uint32Array(module.HEAPU8.buffer, indexPtr);
        let cursor = 0;
        function readArray(count: number) {
            const start = cursor;
            cursor += count;
            return index.slice(start, cursor);
        }

        const rowCount = index[cursor++];
        const pageOffsets = readArray(Math.ceil(rowCount / ROWS_PER_PAGE));
        const targetCount = index[cursor++];
        const branchTargetRows = readArray(targetCount);
        const branchCount = index[cursor++];
        const targets = readArray(branchCount);
        const sources = readArray(branchCount);

        const firstPage = decodeFromWasmMemory(
            module,
            input,
            pageOffsets[1] ?? data.length,
            offset
        );
        return {
            pageOffsets,
            firstPage,
            targets,
            sources,
            rowCount,
            branchTargetRows,
        };
    } finally {
        if (indexPtr) module._free_disassembly_index(indexPtr);
        module._free(input.entryPointsPtr);
    }
}

// Decode several screens per call while bounding the work on a scroll jump.
const ROWS_PER_PAGE = 128;
const MAX_CACHED_PAGES = 4;

type DisassemblerModule = Pick<
    EmscriptenModule,
    "HEAPU8" | "_malloc" | "_free"
> & {
    _index_disassembly(
        inputPtr: number,
        byteLength: number,
        rowsPerPage: number,
        entryPointsPtr: number,
        entryPointCount: number
    ): number;
    _free_disassembly_index(indexPtr: number): void;
    _disassemble(
        inputPtr: number,
        byteLength: number,
        offset: number,
        entryPointsPtr: number,
        entryPointCount: number
    ): number;
    _free_disassembly(jsonPtr: number): void;
    UTF8ToString(ptr: number): string;
};

let initialization: Promise<void> | undefined;
let wasmModule: DisassemblerModule | undefined;

async function loadDisassemblerModule(): Promise<void> {
    const {default: initialize} = await import("@/disasm/generated/disasm.js");
    wasmModule = (await initialize()) as DisassemblerModule;
}

type WasmInput = {
    entryPointsPtr: number;
    entryPointCount: number;
    dataPtr: number;
};

/** Put the entry point offsets first so the u32 array is aligned. */
function copyInput(
    module: DisassemblerModule,
    data: Uint8Array,
    offset: number,
    entryPointOffsets: number[]
): WasmInput {
    const first = lowerBound(entryPointOffsets, offset);
    const end = lowerBound(entryPointOffsets, offset + data.length);
    const entryPointCount = end - first;
    const entryPointBytes = entryPointCount * Uint32Array.BYTES_PER_ELEMENT;
    // Rust slices require a non-null pointer even for an empty segment.
    const entryPointsPtr = module._malloc(
        entryPointBytes + Math.max(1, data.length)
    );
    if (!entryPointsPtr)
        throw new Error("Could not allocate disassembly input");

    if (entryPointCount) {
        const relativeOffsets = new Uint32Array(
            module.HEAPU8.buffer,
            entryPointsPtr,
            entryPointCount
        );
        for (let i = 0; i < entryPointCount; i++) {
            relativeOffsets[i] = entryPointOffsets[first + i] - offset;
        }
    }
    const dataPtr = entryPointsPtr + entryPointBytes;
    module.HEAPU8.set(data, dataPtr);
    return {entryPointsPtr, entryPointCount, dataPtr};
}

function copyToWasmAndDecode(
    module: DisassemblerModule,
    data: Uint8Array,
    offset: number,
    entryPointOffsets: number[]
): DisassemblyRow[] {
    const input = copyInput(module, data, offset, entryPointOffsets);
    try {
        return decodeFromWasmMemory(module, input, data.length, offset);
    } finally {
        module._free(input.entryPointsPtr);
    }
}

/** The caller owns the input buffer. Rust returns a separate JSON string. */
function decodeFromWasmMemory(
    module: DisassemblerModule,
    input: WasmInput,
    byteLength: number,
    offset: number
): DisassemblyRow[] {
    const jsonPtr = module._disassemble(
        input.dataPtr,
        byteLength,
        offset,
        input.entryPointsPtr,
        input.entryPointCount
    );
    try {
        return JSON.parse(module.UTF8ToString(jsonPtr));
    } finally {
        module._free_disassembly(jsonPtr);
    }
}

export type Disassembly = {
    length: number;
    /** Read a zero-based row synchronously, decoding its page if needed. */
    rowAt(index: number): DisassemblyRow;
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

/**
 * Decode 68K instructions using `offset` as the address of the first byte.
 * Rows are available synchronously once Wasm is ready. Keep the input
 * unchanged while using the result because rows may be decoded on demand.
 */
export function disassemble68k(
    data: Uint8Array,
    offset: number,
    signal?: AbortSignal
): Disassembly | Promise<Disassembly> {
    function run(): Disassembly {
        signal?.throwIfAborted();
        return createDisassembly(wasmModule!, data, offset);
    }
    return wasmModule ? run() : initializeDisassembler().then(run);
}

function createDisassembly(
    module: DisassemblerModule,
    data: Uint8Array,
    offset: number
): Disassembly {
    if (data.length <= EAGER_DECODE_BYTES) {
        const rows = data.length
            ? copyToWasmAndDecode(module, data, offset)
            : [];
        return {length: rows.length, rowAt: index => rows[index]};
    }

    // Match index_disassembly in snow/frontend_im/src/disasm.rs. Each row
    // consumes at least one word except for a possible trailing byte.
    // Put the u32 offsets first to keep them aligned in the shared allocation.
    const maxPages = Math.ceil(data.length / (WORD_BYTES * ROWS_PER_PAGE));
    const indexBytes = maxPages * Uint32Array.BYTES_PER_ELEMENT;
    const indexPtr = module._malloc(indexBytes + data.length);
    if (!indexPtr) throw new Error("Could not allocate disassembly index");
    try {
        const inputPtr = indexPtr + indexBytes;
        module.HEAPU8.set(data, inputPtr);
        const rowCount = module._index_disassembly(
            inputPtr,
            data.length,
            ROWS_PER_PAGE,
            indexPtr
        );
        // The scan may grow Wasm memory. Copy just the populated offsets
        // before releasing the buffer, and reuse the input for the first page.
        const pageCount = Math.ceil(rowCount / ROWS_PER_PAGE);
        const pageOffsets = new Uint32Array(
            module.HEAPU8.buffer,
            indexPtr,
            pageCount
        ).slice();
        const firstPage = decodeFromWasmMemory(
            module,
            inputPtr,
            pageOffsets[1] ?? data.length,
            offset
        );
        return createPagedDisassembly(rowCount, firstPage, page => {
            // Page offsets are relative to the input. Restore its origin for
            // the displayed addresses and PC-relative branch targets.
            const start = pageOffsets[page];
            const bytes = data.subarray(start, pageOffsets[page + 1]);
            return copyToWasmAndDecode(module, bytes, offset + start);
        });
    } finally {
        module._free(indexPtr);
    }
}

function createPagedDisassembly(
    rowCount: number,
    firstPage: DisassemblyRow[],
    decodePage: (page: number) => DisassemblyRow[]
): Disassembly {
    // Cache the last few decoded pages for short scrolls back and forth.
    const pageCache = new Map([[0, firstPage]]);
    return {
        length: rowCount,
        rowAt(index) {
            const page = Math.floor(index / ROWS_PER_PAGE);
            let rows = pageCache.get(page);
            if (!rows) {
                rows = decodePage(page);
                if (pageCache.size === MAX_CACHED_PAGES) {
                    // Map iterates in insertion order, so this evicts the oldest page.
                    pageCache.delete(pageCache.keys().next().value!);
                }
                pageCache.set(page, rows);
            }
            return rows[index % ROWS_PER_PAGE];
        },
    };
}

const WORD_BYTES = 2;
// Small segments can skip the index and Snow's 64 KiB length cache.
const EAGER_DECODE_BYTES = 4096;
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
        indexPtr: number
    ): number;
    _disassemble(inputPtr: number, byteLength: number, offset: number): number;
    _free_disassembly(jsonPtr: number): void;
    UTF8ToString(ptr: number): string;
};

let initialization: Promise<void> | undefined;
let wasmModule: DisassemblerModule | undefined;

async function loadDisassemblerModule(): Promise<void> {
    const {default: initialize} = await import("@/disasm/generated/disasm.js");
    wasmModule = (await initialize()) as DisassemblerModule;
}

function copyToWasmAndDecode(
    module: DisassemblerModule,
    data: Uint8Array,
    offset: number
): DisassemblyRow[] {
    const inputPtr = module._malloc(data.length);
    if (!inputPtr) throw new Error("Could not allocate disassembly buffer");
    try {
        module.HEAPU8.set(data, inputPtr);
        return decodeFromWasmMemory(module, inputPtr, data.length, offset);
    } finally {
        module._free(inputPtr);
    }
}

/** The caller owns the input buffer. Rust returns a separate JSON string. */
function decodeFromWasmMemory(
    module: DisassemblerModule,
    inputPtr: number,
    byteLength: number,
    offset: number
): DisassemblyRow[] {
    const jsonPtr = module._disassemble(inputPtr, byteLength, offset);
    try {
        return JSON.parse(module.UTF8ToString(jsonPtr));
    } finally {
        module._free_disassembly(jsonPtr);
    }
}

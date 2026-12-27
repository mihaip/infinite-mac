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
    return (initialization ??= loadDecoder());
}

/** Decode synchronously once Wasm is ready. Cancellation only skips pending work. */
export function disassemble68k(
    data: Uint8Array,
    offset: number,
    signal?: AbortSignal
): DisassemblyRow[] | Promise<DisassemblyRow[]> {
    if (!data.length) return [];
    function run() {
        signal?.throwIfAborted();
        return decode(decoder!, data, offset);
    }
    return decoder ? run() : initializeDisassembler().then(run);
}

type Decoder = Pick<EmscriptenModule, "HEAPU8" | "_malloc" | "_free"> & {
    _disassemble(data: number, length: number, offset: number): number;
    _free_disassembly(json: number): void;
    UTF8ToString(ptr: number): string;
};

let initialization: Promise<void> | undefined;
let decoder: Decoder | undefined;

async function loadDecoder(): Promise<void> {
    const {default: initialize} = await import("@/disasm/generated/disasm.js");
    decoder = (await initialize()) as Decoder;
}

function decode(
    module: Decoder,
    data: Uint8Array,
    offset: number
): DisassemblyRow[] {
    const input = module._malloc(data.length);
    if (!input) throw new Error("Could not allocate disassembly buffer");
    let json = 0;
    try {
        module.HEAPU8.set(data, input);
        json = module._disassemble(input, data.length, offset);
        return JSON.parse(module.UTF8ToString(json));
    } finally {
        // Rust owns the returned CString. Only the input came from _malloc.
        if (json) module._free_disassembly(json);
        module._free(input);
    }
}

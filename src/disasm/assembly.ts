import {type Disassembly, type DisassemblyRow} from "@/disasm/disasm";
import {bytesToHexText} from "@/lib/strings";

/** Self-contained source for GNU as (m68k, 68020 or later). */
export function assemblyListing(
    disassembly: Disassembly,
    data: Uint8Array
): Blob {
    const {traps, labels} = collectSymbols(disassembly, data.length);
    const parts = [LISTING_HEADER];

    // MPW's Traps.a uses OPWORD to let callers write e.g. _GetDItem.
    // Give GNU as the same names without requiring any Macintosh headers.
    for (const [opcode, name] of traps) {
        parts.push(`    .macro ${name} ; .word 0x${hex(opcode)} ; .endm\n`);
    }
    parts.push("\n    .text\n");

    // Keep the list of Blob parts small without joining the whole listing
    // into a single string for large resources.
    const lines: string[] = [];
    for (let i = 0; i < disassembly.length; i++) {
        const row = disassembly.rowAt(i);
        if (labels[row.offset] & LabelFlags.BranchTarget) {
            lines.push(`${label(row.offset)}:\n`);
        }

        const source = instruction(row, labels) ?? rawData(row, data);
        lines.push(`/* ${address(row.offset)} */    ${source}\n`);

        if (lines.length >= LINES_PER_CHUNK) {
            parts.push(lines.join(""));
            lines.length = 0;
        }
    }
    parts.push(lines.join(""));

    return new Blob(parts, {type: "text/plain;charset=utf-8"});
}

export function trapComment(trap: Trap): string {
    return trap.kind === "toolbox" ? "TB trap" : "OS trap";
}

type Trap = NonNullable<DisassemblyRow["trap"]>;

const LISTING_HEADER = `/* 68K disassembly with Macintosh trap macros
 *   m68k-linux-gnu-as -m68020 -o listing.o listing.s
 * Offsets are relative to the original resource. The .text section omits
 * CODE headers and relocation tables. The .word and .byte directives
 * preserve inline data and ambiguous instruction encodings.
 */
`;

const enum LabelFlags {
    RowStart = 1 << 0,
    BranchTarget = 1 << 1,
}

const LINES_PER_CHUNK = 4096;
const MNEMONIC_WIDTH = 8;
const NO_OPERAND_MNEMONICS = new Set([
    "nop",
    "rts",
    "rte",
    "rtr",
    "reset",
    "trapv",
    "illegal",
]);

function collectSymbols(disassembly: Disassembly, byteLength: number) {
    const traps = new Map<number, string>();

    // A branch can point into inline data or the middle of an instruction.
    // Define labels only at row boundaries, including for backward branches.
    const labels = new Uint8Array(byteLength);
    for (let i = 0; i < disassembly.length; i++) {
        const row = disassembly.rowAt(i);
        labels[row.offset] |= LabelFlags.RowStart;

        if (row.target !== undefined && row.target < byteLength) {
            labels[row.target] |= LabelFlags.BranchTarget;
        }

        if (row.trap && row.opcode !== undefined) {
            traps.set(row.opcode, trapName(row.trap, row.opcode));
        }
    }

    return {traps, labels};
}

function trapName(trap: Trap, opcode: number): string {
    // Snow looks up both forms under the same name. Preserve the auto-pop
    // bit even when both variants occur in the same file (Inside Macintosh:
    // Operating System Utilities, chapter 8, "The Auto-Pop Bit").
    const AUTO_POP = 0x0400;
    const autoPop = trap.kind === "toolbox" && (opcode & AUTO_POP) !== 0;
    return `_${trap.name}${autoPop ? "_AutoPop" : ""}`;
}

function address(offset: number): string {
    return hex(offset).padStart(6, "0");
}

function hex(value: number): string {
    return value.toString(16).toUpperCase();
}

function label(offset: number): string {
    return `.L${address(offset)}`;
}

// GNU as manual, "M680x0 Dependent Features", "Motorola Syntax".
// Translate only forms whose original encoding can be preserved. Snow
// formats a linear sweep, so even a decoded row can actually be data.
function instruction(
    row: DisassemblyRow,
    labels: Uint8Array
): string | undefined {
    const {opcode, operands, target, offset} = row;
    if (opcode === undefined) return undefined;

    if (row.trap) {
        const name = trapName(row.trap, opcode);
        return `${name}  | ${trapComment(row.trap)}`;
    }

    const mnemonic = assemblerMnemonic(row.mnemonic);
    const [op, size] = mnemonic.split(".");
    const column = mnemonic.padEnd(MNEMONIC_WIDTH);

    if (target !== undefined) {
        // Keep a relative expression when there's no row to label at the target.
        const destination =
            labels[target] & LabelFlags.RowStart
                ? label(target)
                : relative(target - offset);

        if (op === "jsr" || op === "jmp") {
            return `${column} (${destination},%pc)`;
        }

        if (op.startsWith("db")) {
            const counterRegister = opcode & 7;
            return `${column} %d${counterRegister},${destination}`;
        }

        return `${column} ${destination}`;
    }

    if (op === "moveq") {
        // Sign-extend the low byte. Snow displays the raw byte, but GNU as
        // expects a signed immediate.
        const value = (opcode << 24) >> 24;
        const destinationRegister = (opcode >> 9) & 7;
        return `${column} #${value},%d${destinationRegister}`;
    }

    if (!operands) {
        return NO_OPERAND_MNEMONICS.has(op) ? op : undefined;
    }

    // Split between operands, keeping the comma inside (displacement,An).
    const args = operands.split(/, *(?![^()]*\))/);
    if (!supportedOperands(op, size, args)) return undefined;

    const formatted = args.map(arg => formatOperand(arg, row));
    if (formatted.includes(undefined)) return undefined;

    return `${column} ${formatted.join(",")}`;
}

function assemblerMnemonic(mnemonic: string): string {
    const name = mnemonic.toLowerCase();
    if (name === "unlink") {
        return "unlk";
    }

    // Snow adds a .d suffix to packed decimal instructions. GNU as
    // infers the size from the operation.
    if (name === "abcd.d" || name === "sbcd.d" || name === "nbcd.d") {
        return name.slice(0, -2);
    }

    return name;
}

// Snow can decode invalid addressing modes in inline data. Accept only
// operand combinations the assembler can reproduce without changing them.
function supportedOperands(
    op: string,
    size: string,
    [src, dst]: string[]
): boolean {
    if (size === "b") {
        // A nonzero high byte on a byte immediate would be lost on reassembly.
        if (/^#\$[0-9A-F]{3}/.test(src)) return false;

        // Address registers can't be used directly as byte operands.
        if (src.startsWith("A") || dst?.startsWith("A")) return false;
    }

    switch (op) {
        case "move":
            // MOVE to or from USP always pairs it with an address register.
            if (src === "USP" || dst === "USP") return true;
            if (dst === "SR" || dst === "CCR") {
                return !src.startsWith("A");
            }

            // GNU as shortens MOVE.L #imm,Dn to MOVEQ for signed bytes.
            if (size === "l" && src.startsWith("#$") && dst.startsWith("D")) {
                const value = parseInt(src.slice(2), 16) | 0;
                if (value >= -128 && value <= 127) return false;
            }
            return isWritableData(dst);
        case "movem":
            // Only stores allow predecrement, and only loads allow postincrement.
            if (src.startsWith("[")) {
                return /^-?\(/.test(dst) && !dst.endsWith("+");
            }
            return src.startsWith("(");
        case "lea":
        case "pea":
        case "jsr":
        case "jmp":
            return (
                (src.startsWith("(") && !src.endsWith("+")) ||
                src.startsWith("$")
            );
        case "and":
        case "or":
        case "eor":
            if (src.startsWith("A")) return false;
            return !src.startsWith("#") && isWritableData(dst);
        case "add":
        case "sub":
        case "cmp":
            // GNU as selects the immediate opcode for e.g. ADD.W #1,D0.
            return !src.startsWith("#") && isWritableData(dst);
        case "addi":
        case "subi":
        case "cmpi":
        case "andi":
        case "ori":
        case "eori":
            return isWritableData(dst);
        case "addq":
        case "subq":
            return dst.startsWith("A") || isWritableData(dst);
        case "btst":
        case "bchg":
        case "bset":
        case "bclr":
            return (
                (!src.startsWith("#") || Number(src.slice(1)) <= 255) &&
                isWritableData(dst)
            );
        case "muls":
        case "mulu":
        case "divs":
        case "divu":
            return size !== "l" && !src.startsWith("A");
        case "adda":
        case "suba":
            // Snow reverses the operands of the long form.
            return size === "w";
        case "movea":
        case "movep":
        case "cmpa":
        case "cmpm":
        case "addx":
        case "subx":
        case "exg":
        case "abcd":
        case "sbcd":
        case "pack":
        case "unpk":
        case "tst":
        case "link":
        case "unlk":
        case "rtd":
        case "swap":
        case "ext":
        case "extb":
        case "trap":
        case "stop":
            return true;
        case "clr":
        case "neg":
        case "negx":
        case "not":
        case "nbcd":
        case "tas":
            return isWritableData(src);
        default: {
            // With no count operand, shifts and rotates operate on a
            // single writable memory word.
            if (/^(as|ls|ro|rox)[lr]$/.test(op)) {
                return Boolean(dst) || /^-?\(/.test(src);
            }

            const isSetCondition =
                /^s(t|f|hi|ls|cc|cs|ne|eq|vc|vs|pl|mi|ge|lt|gt|le)$/.test(op);
            return isSetCondition && isWritableData(src);
        }
    }
}

// Data register or writable memory. Snow prints PC-relative addresses
// with a leading $ and absolute addresses in parentheses.
function isWritableData(arg: string): boolean {
    return /^(D|-?\()/.test(arg);
}

function formatOperand(arg: string, row: DisassemblyRow): string | undefined {
    if (arg === "SR" || arg === "CCR" || arg === "USP") {
        return `%${arg.toLowerCase()}`;
    }

    if (/^([AD]\d|-?\(A\d\)\+?)$/.test(arg)) {
        return arg.toLowerCase().replace(/[ad]/, "%$&");
    }

    if (/^#(\$[0-9A-F]+|-?\d+)$/.test(arg)) {
        return arg.replace("$", "0x");
    }

    // Snow encloses MOVEM register lists in brackets. GNU as expects %d0/%d1.
    if (/^\[[AD]\d(\/[AD]\d)*\]$/.test(arg)) {
        return arg.slice(1, -1).toLowerCase().replaceAll(/[ad]/g, "%$&");
    }

    const displacement = /^\(\$([0-9A-F]+),A(\d)\)$/.exec(arg);
    if (displacement) {
        return addressWithDisplacement(displacement[2], displacement[1]);
    }

    // Snow prints MOVEP's displacement as (An+$xxxx) instead of ($xxxx,An).
    const movep = /^\(A(\d)\+\$([0-9A-F]+)\)$/.exec(arg);
    if (movep) {
        return addressWithDisplacement(movep[1], movep[2]);
    }

    const absolute = /^\(\$([0-9A-F]+)\)$/.exec(arg);
    if (absolute) {
        return absoluteAddress(absolute[1]);
    }

    if (/^\$[0-9A-F]+$/.test(arg)) {
        // Snow prints absolute jump addresses without parentheses and
        // resolves (d16,PC) operands to resource addresses.
        if (row.mnemonic === "JSR" || row.mnemonic === "JMP") {
            return absoluteAddress(arg.slice(1));
        }

        const distance = parseInt(arg.slice(1), 16) - row.offset;
        return `(${relative(distance)},%pc)`;
    }

    // In particular, Snow's text can omit the scale of an indexed operand.
    return undefined;
}

function relative(distance: number): string {
    const signed = distance | 0;
    return signed < 0 ? `.${signed}` : `.+${signed}`;
}

// Pin the width. GNU as can otherwise drop a zero displacement or
// shorten an absolute long address that fits in a word.
function addressWithDisplacement(register: string, digits: string): string {
    const value = parseInt(digits, 16) | 0;
    return `(${value}.w,%a${register})`;
}

function absoluteAddress(digits: string): string {
    return `0x${digits}.${digits.length === 4 ? "w" : "l"}`;
}

function rawData(row: DisassemblyRow, data: Uint8Array): string {
    const {offset, length, opcode, mnemonic, operands} = row;
    const bytes = data.subarray(offset, offset + length);
    const directive = length === 1 ? ".byte" : ".word";
    const words = bytesToHexText(bytes).replaceAll(" ", ", 0x");
    const comment =
        opcode === undefined ? "" : `  | ${mnemonic.toLowerCase()} ${operands}`;
    return `${directive.padEnd(MNEMONIC_WIDTH)} 0x${words}${comment}`;
}

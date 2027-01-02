import {
    BinaryReader,
    type BinaryType,
    type BinaryValueOf,
    bytes,
} from "@/lib/binary";
import {
    BitMap,
    bitmapRowBytes,
    ColorSpec,
    ColorTableHeader,
    PixMap,
    Rect,
    RGBColor,
} from "@/emulator/common/toolbox/quickdraw";
import {macRoman, pstring} from "@/emulator/common/toolbox/strings";
import {formatByteSize} from "@/lib/strings";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";

export type ResourceField = {
    name: string;
    offset: number;
    length: number;
    value?: string;
    color?: string;
    reference?: ResourceReference;
    bitmap?: DecodedBitmap;
    children?: ResourceField[];
};

export type ResourceReference = {type: string; resourceId: number};

export type FieldValue = Pick<
    ResourceField,
    "value" | "color" | "reference" | "bitmap"
>;

/** Read named fields while retaining their byte ranges for the inspector. */
export class FieldReader {
    fields: ResourceField[] = [];
    #reader: BinaryReader;

    constructor(private data: Uint8Array) {
        this.#reader = new BinaryReader(data);
    }

    get position() {
        return this.#reader.position;
    }

    /** Move to an offset relative to the start of the resource. */
    seek(offset: number) {
        this.#reader = this.#reader.at(offset);
    }

    get remaining() {
        return this.data.length - this.#reader.position;
    }

    get nextByte() {
        return this.data[this.#reader.position];
    }

    /** Inspect a value without consuming bytes or adding a field. */
    peek<T>(type: BinaryType<T>): T {
        return this.#reader.at(this.position).read(type);
    }

    read<T>(
        name: string,
        type: BinaryType<T>,
        format?: (value: T) => string | FieldValue
    ): T {
        const offset = this.#reader.position;
        const length = type.byteLength;
        const value = this.#reader.read(type);
        const description = format
            ? format(value)
            : describe(type, value, offset);
        this.fields.push({
            name,
            offset,
            length,
            ...(typeof description === "string"
                ? {value: description}
                : description),
        });
        return value;
    }

    string(name: string, length?: number): string {
        const offset = this.#reader.position;
        const text = (
            length === undefined
                ? pstring(this.data, offset, 255)
                : macRoman.decode(this.data.subarray(offset, offset + length))
        ).replace(/\r\n?/g, "\n");
        // Selection uses the encoded byte length, even if newline normalization
        // changes the displayed string's length.
        this.read(
            name,
            bytes(length ?? this.nextByte + 1),
            () => text || "(empty)"
        );
        return text;
    }

    group(name: string, read: () => string | FieldValue) {
        const parent = this.fields;
        const children: ResourceField[] = [];
        const field: ResourceField = {
            name,
            offset: this.#reader.position,
            length: 0,
            children,
        };
        this.fields.push(field);
        this.fields = children;
        try {
            const description = read();
            Object.assign(
                field,
                typeof description === "string"
                    ? {value: description}
                    : description
            );
        } finally {
            // Keep completed children and their consumed range selectable if
            // a later field in the group fails.
            field.length = this.#reader.position - field.offset;
            this.fields = parent;
        }
    }

    /** Skip padding to the next two-byte boundary (Rez's `align word`). */
    alignToWord() {
        if (this.#reader.position % 2) this.skipByte();
    }

    skipByte() {
        this.#reader.u8();
    }
}

export function byteCount(data: Uint8Array): string {
    return formatByteSize(data.length);
}

export function reference(type: string): (resourceId: number) => FieldValue {
    return resourceId => ({
        value: `${type} ${resourceId}`,
        reference: {type, resourceId},
    });
}

export function hex(value: number): string {
    return `$${value.toString(16).toUpperCase()}`;
}

/** Retain the raw value and list each known set bit on its own line. */
export function flags(
    definitions: Record<number, string>
): (value: number) => string {
    return value => [hex(value), ...flagNames(definitions, value)].join("\n");
}

function flagNames(
    definitions: Record<number, string>,
    value: number
): string[] {
    return Object.entries(definitions)
        .filter(([mask]) => value & Number(mask))
        .map(([, label]) => label);
}

// MacTypes.h, Style (formerly Quickdraw.h).
const TEXT_STYLES = {
    0x01: "Bold",
    0x02: "Italic",
    0x04: "Underline",
    0x08: "Outline",
    0x10: "Shadow",
    0x20: "Condensed",
    0x40: "Extended",
};

export const textStyle: (value: number) => string = flags(TEXT_STYLES);

export function textStyleNames(value: number): string[] {
    return flagNames(TEXT_STYLES, value);
}

/** Each nibble stores a decimal digit, so its hexadecimal spelling is decimal text. */
export function bcd(value: number): string {
    return value.toString(16);
}

// The Boolean occupies the high byte, followed by a padding byte.
export function paddedBoolean(value: number): string {
    return yesNo(value >> 8);
}

export function yesNo(value: number): string {
    return value ? "Yes" : "No";
}

// Project the decoded value through its fixed layout to retain byte offsets.
function describe(
    type: BinaryType<unknown>,
    value: unknown,
    offset: number
): Pick<ResourceField, "value" | "children" | "color"> {
    if (type === RGBColor) {
        return describeColor(value as BinaryValueOf<typeof RGBColor>);
    }
    if (type === ColorSpec) {
        const {value: index, rgb} = value as BinaryValueOf<typeof ColorSpec>;
        const color = describeColor(rgb);
        return {...color, value: `${index} · ${color.value}`};
    }
    if (!type.fields) {
        return {value: String(value)};
    }
    const record = value as Record<string, unknown>;
    const children = type.fields.map(([name, field]) => {
        const length = field.byteLength;
        const child = {
            name,
            offset,
            length,
            ...describe(field, record[name], offset),
        };
        if (type === ColorTableHeader && name === "ctFlags") {
            child.value = formatColorTableFlags(record[name] as number);
        }
        offset += length;
        return child;
    });
    if (type === Rect) {
        const {top, left, bottom, right} = value as BinaryValueOf<typeof Rect>;
        return {children, value: `${top}, ${left}, ${bottom}, ${right}`};
    }
    if (type === PixMap || type === BitMap) {
        const bitmap = value as BinaryValueOf<typeof PixMap | typeof BitMap>;
        const {top, left, bottom, right} = bitmap.bounds;
        const depth = "pixelSize" in bitmap ? bitmap.pixelSize : 1;
        return {
            children,
            value: `${right - left}×${bottom - top}, ${depth}-bit · ${formatByteSize(bitmapRowBytes(bitmap))}/row`,
        };
    }
    return {children};
}

function describeColor({
    red,
    green,
    blue,
}: BinaryValueOf<typeof RGBColor>): Pick<ResourceField, "value" | "color"> {
    return {
        value: `${red}, ${green}, ${blue}`,
        color: `rgb(${red >>> 8}, ${green >>> 8}, ${blue >>> 8})`,
    };
}

// Quickdraw.h, ColorTable.ctFlags: the high bit distinguishes device tables.
const formatColorTableFlags = flags({0x8000: "Device color table"});

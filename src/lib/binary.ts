/**
 * A big-endian cursor over binary data.
 */
export class BinaryReader {
    #position = 0;
    #view: DataView;

    constructor(private data: Uint8Array) {
        this.#view = new DataView(
            data.buffer,
            data.byteOffset,
            data.byteLength
        );
    }

    read<T>(type: BinaryType<T>): T {
        return type.read(this);
    }

    get position(): number {
        return this.#position;
    }

    /**
     * Fork a cursor at an offset relative to the start of this reader's data.
     */
    at(offset: number): BinaryReader {
        const reader = new BinaryReader(this.data);
        reader.#position = offset;
        return reader;
    }

    /**
     * Create a reader over a subarray, with offsets starting at zero.
     */
    subarray(start: number, end: number): BinaryReader {
        return new BinaryReader(this.data.subarray(start, end));
    }

    bytes(length: number): Uint8Array {
        const start = this.#take(length);
        return this.data.subarray(start, start + length);
    }

    u8(): number {
        return this.#view.getUint8(this.#take(1));
    }
    i8(): number {
        return this.#view.getInt8(this.#take(1));
    }
    i16(): number {
        return this.#view.getInt16(this.#take(2));
    }
    u16(): number {
        return this.#view.getUint16(this.#take(2));
    }
    u32(): number {
        return this.#view.getUint32(this.#take(4));
    }
    i32(): number {
        return this.#view.getInt32(this.#take(4));
    }

    #take(length: number): number {
        const start = this.#position;
        this.#position += length;
        return start;
    }
}

export type BinaryType<T> = {
    byteLength: number;
    readonly fields?: readonly (readonly [string, BinaryType<unknown>])[];
    read(reader: BinaryReader): T;
};

export type BinaryValueOf<T> =
    T extends BinaryType<infer Value> ? Value : never;

/**
 * Fixed fields are consumed in declaration order, without implicit padding.
 */
export function struct<
    const Fields extends Record<string, BinaryType<unknown>>,
>(
    fields: Fields
): BinaryType<{[Key in keyof Fields]: BinaryValueOf<Fields[Key]>}> {
    const entries = Object.entries(fields);
    return {
        fields: entries,
        byteLength: entries.reduce(
            (size, [, field]) => size + field.byteLength,
            0
        ),
        read(reader) {
            return Object.fromEntries(
                entries.map(([name, field]) => [name, reader.read(field)])
            ) as {
                [Key in keyof Fields]: BinaryValueOf<Fields[Key]>;
            };
        },
    };
}

export const u8: BinaryType<number> = {
    byteLength: 1,
    read: reader => reader.u8(),
};
export const i8: BinaryType<number> = {
    byteLength: 1,
    read: reader => reader.i8(),
};
export const i16: BinaryType<number> = {
    byteLength: 2,
    read: reader => reader.i16(),
};
export const u16: BinaryType<number> = {
    byteLength: 2,
    read: reader => reader.u16(),
};
export const u32: BinaryType<number> = {
    byteLength: 4,
    read: reader => reader.u32(),
};
export const i32: BinaryType<number> = {
    byteLength: 4,
    read: reader => reader.i32(),
};
export function bytes(length: number): BinaryType<Uint8Array> {
    return {byteLength: length, read: reader => reader.bytes(length)};
}

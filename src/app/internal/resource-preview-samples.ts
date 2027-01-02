export type ResourcePreviewSample = {
    id: string;
    label: string;
    type: string;
    resourceId: number;
    name?: string;
    data: Uint8Array;
    relatedResources?: readonly Pick<
        ResourcePreviewSample,
        "type" | "resourceId" | "name" | "data"
    >[];
};

/** Infer metadata from the inspector's `type ID name.data` download format. */
export async function resourceFromFile(
    file: File
): Promise<ResourcePreviewSample> {
    const match = /^(.{1,4}) (-?\d+)(?: (.*))?\.data$/.exec(file.name);
    return {
        id: "custom",
        label: file.name,
        type: match?.[1] ?? "",
        resourceId: match ? Number(match[2]) : 128,
        name: match?.[3],
        data: new Uint8Array(await file.arrayBuffer()),
    };
}

export const RESOURCE_PREVIEW_SAMPLES: readonly ResourcePreviewSample[] = [
    {
        id: "raw",
        label: "Raw data (DATA)",
        type: "DATA",
        resourceId: 128,
        name: "Raw resource",
        data: Uint8Array.from({length: 2051}, (_, index) => index % 256),
    },
    {
        id: "sound",
        label: "Sampled sound (snd)",
        type: "snd ",
        resourceId: 128,
        name: "Test tone",
        data: sampledSound(),
    },
    {
        id: "font",
        label: "Bitmapped font (NFNT)",
        type: "NFNT",
        resourceId: 128,
        name: "Mini",
        data: bitmapFont(),
        // MPW SysTypes.r, 'FOND' and 'finf': one plain 8 pt face in family 42.
        relatedResources: [
            {
                type: "FOND",
                resourceId: 42,
                name: "Mini",
                data: Uint8Array.from(
                    words(0, 42, 32, 122, ...Array(21).fill(0), 2, 0, 8, 0, 128)
                ),
            },
            {
                type: "finf",
                resourceId: 128,
                data: Uint8Array.from(words(1, 42, 0, 8)),
            },
        ],
    },
    {
        id: "code-zero",
        label: "Jump table (CODE 0)",
        type: "CODE",
        resourceId: 0,
        data: Uint8Array.from([
            ...words(0, 48, 0, 4096, 0, 16, 0, 32),
            ...words(4, 0x3f3c, 1, 0xa9f0),
            ...words(20, 0x3f3c, 2, 0xa9f0),
        ]),
        relatedResources: [
            {
                type: "CODE",
                resourceId: 1,
                data: Uint8Array.from([
                    ...words(0, 1),
                    ...words(0x4ead, 42, 0x4e75), // JSR through the second entry.
                ]),
            },
            {
                type: "CODE",
                resourceId: 2,
                data: Uint8Array.from([
                    ...words(8, 1),
                    ...words(0x4e56, 0, 0x7000, 0x7200),
                    ...words(0x7400, 0x7600, 0x4e5e, 0x4e75),
                    ...words(0x7001, 0x4e75),
                ]),
            },
        ],
    },
    {
        id: "code-zero-far",
        label: "Far jump table (CODE 0)",
        type: "CODE",
        resourceId: 0,
        data: Uint8Array.from([
            ...words(0, 64, 0, 4096, 0, 32, 0, 32),
            ...words(4, 0x3f3c, 3, 0xa9f0), // Near bootstrap entry.
            ...words(0, 0xffff, 0, 0), // Switch to far entries.
            ...words(1, 0xa9f0, 0, 40),
            ...words(2, 0xa9f0, 1, 0),
        ]),
    },
    {
        id: "code-near",
        label: "Near segment (CODE)",
        type: "CODE",
        resourceId: 1,
        data: Uint8Array.from([
            ...words(0, 1),
            ...words(0x4e56, 0, 0x7000, 0x4e5e, 0x4e75),
        ]),
    },
    {
        id: "code-traps",
        label: "68K Toolbox traps (CODE)",
        type: "CODE",
        resourceId: 1,
        data: Uint8Array.from([
            ...words(0, 1),
            ...words(0x4e56, 0xfff0), // LINK A6,#-16
            ...words(0x2f2e, 8, 0x3f3c, 12),
            ...words(0x486e, 0xfff8, 0x486e, 0xfffc, 0x486e, 0xfff0),
            ...words(0xa98d), // _GetDItem
            ...words(0x2f2e, 0xfffc, 0x4267, 0xa95d), // _HiliteControl
            ...words(0x4e5e, 0x4e75),
        ]),
    },
    {
        id: "code-branches",
        label: "68K branches (CODE)",
        type: "CODE",
        resourceId: 1,
        // Count bytes up to the first NUL or space. Both exits share a label.
        data: Uint8Array.from([
            ...words(0, 1),
            ...words(0x7000), // MOVEQ #0,D0
            ...words(0x1218), // loop: MOVE.B (A0)+,D1
            ...words(0x670a), // BEQ.S done
            ...words(0x0c01, 0x0020), // CMPI.B #$20,D1
            ...words(0x6704), // BEQ.S done
            ...words(0x5280), // ADDQ.L #1,D0
            ...words(0x60f2), // BRA.S loop
            ...words(0x4e75), // done: RTS
        ]),
    },
    {
        id: "code-far",
        label: "Far segment (CODE)",
        type: "CODE",
        resourceId: 1,
        data: Uint8Array.from([
            ...words(0xffff, 0),
            ...words(0, 32, 0, 1, 0, 32768, 0, 2),
            ...words(0, 54, 0, 0, 0, 58, 0, 0, 0, 0),
            ...words(0x207c, 0, 32, 0x227c, 0, 40, 0x4e75),
            ...words(0x1500, 0), // A5 relocation at byte 42, terminator, padding.
            ...words(0x1800, 0), // Segment relocation at byte 48, terminator, padding.
        ]),
    },
    {
        id: "driver",
        label: "Device driver (DRVR)",
        type: "DRVR",
        resourceId: 0,
        data: Uint8Array.from([
            ...words(0x0f00, 0, 0, 0),
            ...words(0x1c, 0x20, 0x24, 0x24, 0x28),
            ...pascalString(".Demo1"),
            0,
            ...words(0), // Inline data just before Open.
            ...words(0x7000, 0x6008), // Open: MOVEQ #0,D0 / BRA.S Close
            ...words(0x70ff, 0x4e75), // Prime
            ...words(0x7000, 0x4e75), // Control and Status
            ...words(0x4e75), // Close
        ]),
    },
    {
        id: "string",
        label: "String (STR)",
        type: "STR ",
        resourceId: 128,
        data: Uint8Array.from(pascalString("Caf\x8e\rSecond line")),
    },
    {
        id: "string-list",
        label: "String list (STR#)",
        type: "STR#",
        resourceId: 128,
        data: Uint8Array.from([
            ...words(3),
            ...pascalString("Caf\x8e"),
            ...pascalString("First line\rSecond line"),
            ...pascalString(""),
        ]),
    },
    {
        id: "bundle",
        label: "File type bundle (BNDL)",
        type: "BNDL",
        resourceId: 128,
        data: Uint8Array.from([
            ...fourCC("DEMO"),
            ...words(0, 1), // Version and resource type count minus one.
            ...fourCC("ICN#"),
            ...words(2, 0, 128, 1, 129, 2, 130),
            ...fourCC("FREF"),
            ...words(1, 0, 128, 1, 129),
        ]),
        relatedResources: [
            {
                type: "ICN#",
                resourceId: 128,
                data: iconWithMask(
                    32,
                    (x, y) => Math.hypot(x - 15.5, y - 15.5) < 12
                ),
            },
            {
                type: "ICN#",
                resourceId: 129,
                data: iconWithMask(
                    32,
                    (x, y) => x >= 7 && x < 25 && y >= 3 && y < 29
                ),
            },
            ...colorIconVariants(128, 8),
            ...colorIconVariants(128, 4),
            ...colorIconVariants(129, 4),
            {
                type: "ics#",
                resourceId: 128,
                data: iconWithMask(
                    16,
                    (x, y) => Math.hypot(x - 7.5, y - 7.5) < 6
                ),
            },
            {
                type: "ics#",
                resourceId: 129,
                data: iconWithMask(
                    16,
                    (x, y) => x >= 3 && x < 13 && y >= 1 && y < 15
                ),
            },
            // ICN# 130 is deliberately absent to exercise unresolved references.
            {
                type: "FREF",
                resourceId: 128,
                data: Uint8Array.from([...fourCC("APPL"), ...words(0), 0]),
            },
            {
                type: "FREF",
                resourceId: 129,
                data: Uint8Array.from([...fourCC("TEXT"), ...words(1), 0]),
            },
        ],
    },
    {
        id: "menu",
        label: "Menu (MENU)",
        type: "MENU",
        resourceId: 128,
        name: "File",
        data: Uint8Array.from([
            ...words(128, 0, 0, 0, 0, 0xffff, 0xfffb),
            ...pascalString("File"),
            ...pascalString("Open"),
            ...words(0x004f, 0), // Command-O.
            ...pascalString("Save"),
            ...words(0x0053, 0), // Command-S.
            0,
        ]),
    },
    {
        id: "dialog-items",
        label: "Dialog items (DITL)",
        type: "DITL",
        resourceId: 128,
        data: Uint8Array.from([
            ...words(3), // Item count minus one.
            ...words(0, 0, 44, 90, 64, 150),
            4,
            ...pascalString("OK"),
            ...words(0, 0, 8, 46, 28, 150),
            0x88,
            ...pascalString("Hello"),
            0,
            ...words(0, 0, 8, 8, 40, 40),
            ...words(0xa002, 128), // Disabled ICON reference.
            ...words(0, 0, 44, 8, 84, 88),
            ...words(0x4002, 128), // PICT reference.
        ]),
        relatedResources: [
            {
                type: "ICON",
                resourceId: 128,
                data: monochromeBitmap(
                    32,
                    (x, y) => Math.hypot(x - 15.5, y - 15.5) < 12
                ),
            },
            {type: "cicn", resourceId: 128, data: colorIcon()},
            {type: "PICT", resourceId: 128, data: picture()},
        ],
    },
    {
        id: "system-error",
        label: "System error alert table (DSAT)",
        type: "DSAT",
        resourceId: 2,
        data: systemErrorAlertTable(),
    },
    {
        id: "component",
        label: "Component registration (thng)",
        type: "thng",
        resourceId: 128,
        data: Uint8Array.from([
            ...fourCC("imco"),
            ...fourCC("demo"),
            ...fourCC("TEST"),
            ...words(0x8000, 0, 0, 0), // Flags and mask.
            ...fourCC("cdec"),
            ...words(128),
            ...fourCC("strn"),
            ...words(128),
            ...fourCC("stri"),
            ...words(128),
            ...fourCC("cicn"),
            ...words(128),
            ...words(1, 0, 0, 9, 0), // Version, registration flags, icon family.
            ...words(0, 2), // Platform count.
            ...words(0x8000, 0),
            ...fourCC("cdec"),
            ...words(128, 1), // 68K code.
            ...words(0x8000, 0),
            ...fourCC("cpnt"),
            ...words(129, 2), // PowerPC code.
            ...fourCC("thnr"),
            ...words(128),
        ]),
        relatedResources: [
            {
                type: "strn",
                resourceId: 128,
                data: Uint8Array.from(pascalString("Demo codec")),
            },
            {
                type: "stri",
                resourceId: 128,
                data: Uint8Array.from(pascalString("Sample image compressor.")),
            },
            {type: "cicn", resourceId: 128, data: colorIcon()},
            {
                type: "thnr",
                resourceId: 128,
                data: Uint8Array.from([
                    ...fourCC("PICT"),
                    ...words(1, 0),
                    ...fourCC("PICT"),
                    ...words(128, 0),
                ]),
            },
            {type: "PICT", resourceId: 128, data: picture()},
        ],
    },
    {
        id: "animated-cursor",
        label: "Animated cursor (acur)",
        type: "acur",
        resourceId: 128,
        data: Uint8Array.from(words(3, 0, 128, 0, 129, 0, 130, 0)),
        relatedResources: cursorResources(),
    },
    {
        id: "tool-palette",
        label: "Tool palette (TOOL)",
        type: "TOOL",
        resourceId: 128,
        data: Uint8Array.from(words(3, 1, 128, 129, 130)),
        relatedResources: cursorResources(),
    },
    {
        id: "version",
        label: "Version (vers)",
        type: "vers",
        resourceId: 1,
        data: Uint8Array.from([
            0x12,
            0x34,
            0x60,
            5,
            ...words(0),
            ...pascalString("12.3.4b5"),
            ...pascalString("Version 12.3.4 beta\rCaf\x8e"),
        ]),
    },
    {
        id: "application-size",
        label: "Application memory (SIZE)",
        type: "SIZE",
        resourceId: -1,
        data: Uint8Array.from(words(0x58c0, 0x0010, 0, 0x0008, 0)),
    },
    {
        id: "color-table",
        label: "Color table (clut)",
        type: "clut",
        resourceId: 128,
        data: Uint8Array.from([
            ...words(0, 1, 0, 3),
            ...words(0, 0xffff, 0xffff, 0xffff),
            ...words(1, 0xffff, 0, 0),
            ...words(2, 0, 0xffff, 0),
            ...words(3, 0, 0, 0xffff),
        ]),
    },
    {
        id: "icon",
        label: "Monochrome icon (ICON)",
        type: "ICON",
        resourceId: 128,
        name: "Circle",
        data: monochromeBitmap(
            32,
            (x, y) => Math.hypot(x - 15.5, y - 15.5) < 12
        ),
    },
    {
        id: "small-icons",
        label: "Multiple small icons (SICN)",
        type: "SICN",
        resourceId: 128,
        name: "Shapes",
        data: Uint8Array.from([
            ...monochromeBitmap(
                16,
                (x, y) => x >= 3 && x < 13 && y >= 3 && y < 13
            ),
            ...monochromeBitmap(16, (x, y) => Math.hypot(x - 7.5, y - 7.5) < 6),
            ...monochromeBitmap(
                16,
                (x, y) => Math.abs(x - y) < 2 || Math.abs(15 - x - y) < 2
            ),
        ]),
    },
    {
        id: "cursor",
        label: "Cursor with hotspot (CURS)",
        type: "CURS",
        resourceId: 128,
        name: "Crosshair",
        data: cursor(),
    },
    {
        id: "patterns",
        label: "Patterns (PAT#)",
        type: "PAT#",
        resourceId: 128,
        name: "Textures",
        data: Uint8Array.from([
            ...words(3),
            ...words(0xaa55, 0xaa55, 0xaa55, 0xaa55),
            ...words(0x8822, 0x8822, 0x8822, 0x8822),
            ...words(0xff00, 0, 0xff00, 0),
        ]),
    },
    {
        id: "color-icon",
        label: "Color icon with mask (cicn)",
        type: "cicn",
        resourceId: 128,
        name: "Color tiles",
        data: colorIcon(),
    },
    {
        id: "picture",
        label: "Vector picture (PICT)",
        type: "PICT",
        resourceId: 128,
        name: "Shapes",
        data: picture(),
    },
];

function systemErrorAlertTable(): Uint8Array {
    const message = [
        ...new TextEncoder().encode("An error occurred./Please restart."),
        0,
    ];
    if (message.length % 2) message.push(0);
    const definitions: [number, number[]][] = [
        [32767, words(-1, 0, -2, -3, -5)],
        [-1, [...words(36, 64), ...message]],
        [
            -2,
            [
                ...words(16, 16, 48, 48),
                ...monochromeBitmap(32, (x, y) => x === y || x + y === 31),
            ],
        ],
        [-3, words(0x4e75)],
        [-5, words(1, -6, 60, 64, 80, 144, -3)],
        [-4, words(1, -6, 60, 64, 80, 144, -3)],
        [-6, Array.from(new TextEncoder().encode("Restart "))],
    ];
    return Uint8Array.from([
        ...words(definitions.length),
        ...definitions.flatMap(([id, data]) => [
            ...words(id, data.length),
            ...data,
        ]),
    ]);
}

function monochromeBitmap(
    size: number,
    pixel: (x: number, y: number) => boolean
): Uint8Array {
    const rowBytes = size / 8;
    const data = new Uint8Array(rowBytes * size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (pixel(x, y)) data[y * rowBytes + (x >> 3)] |= 0x80 >> (x % 8);
        }
    }
    return data;
}

function cursor(diagonal = false): Uint8Array {
    const image = monochromeBitmap(16, (x, y) =>
        diagonal ? x === y : x === 7 || y === 7
    );
    const mask = monochromeBitmap(16, (x, y) =>
        diagonal
            ? Math.abs(x - y) <= 1
            : Math.abs(x - 7) <= 1 || Math.abs(y - 7) <= 1
    );
    const hotspot = diagonal ? 0 : 7;
    return Uint8Array.from([...image, ...mask, ...words(hotspot, hotspot)]);
}

function cursorResources() {
    // Leave CURS 130 absent to exercise unresolved frame and tool references.
    return [
        {type: "CURS", resourceId: 128, name: "Crosshair", data: cursor()},
        {type: "CURS", resourceId: 129, name: "Diagonal", data: cursor(true)},
    ];
}

function picture(): Uint8Array {
    return Uint8Array.from([
        ...words(0, 0, 0, 80, 160), // Size and picture frame.
        0x11,
        0x01, // Version 1.
        0x30,
        ...words(4, 4, 76, 156), // FrameRect.
        0x51,
        ...words(20, 60, 60, 100), // PaintOval.
        0xff, // EndPic.
    ]);
}

function iconWithMask(
    size: number,
    pixel: (x: number, y: number) => boolean
): Uint8Array {
    const bitmap = monochromeBitmap(size, pixel);
    return Uint8Array.from([...bitmap, ...bitmap]);
}

function colorIconVariants(resourceId: number, depth: 4 | 8) {
    return (
        [
            ["icl", 32],
            ["ics", 16],
        ] as const
    ).map(([prefix, size]) => ({
        type: `${prefix}${depth}`,
        resourceId,
        data: new Uint8Array((size * size * depth) / 8).fill(
            depth === 8 ? 5 : 0x66
        ),
    }));
}

function colorIcon(): Uint8Array {
    const size = 16;
    const mask = monochromeBitmap(
        size,
        (x, y) => Math.hypot(x - 7.5, y - 7.5) < 7
    );
    const pixels = Uint8Array.from({length: size * size}, (_, index) => {
        const x = index % size;
        const y = Math.floor(index / size);
        return ((Math.floor(x / 4) + Math.floor(y / 4)) % 3) + 1;
    });
    return Uint8Array.from([
        // PixMap fields.
        ...words(0, 0), // baseAddr.
        ...words(0x8000 | size), // rowBytes.
        ...words(0, 0, size, size), // bounds.
        ...words(0, 0, 0, 0), // pmVersion, packType, packSize.
        ...words(72, 0, 72, 0), // hRes, vRes (16.16 fixed point).
        ...words(0, 8, 1, 8), // pixelType, pixelSize, cmpCount, cmpSize.
        ...words(0, 0, 0, 0, 0, 0), // planeBytes, pmTable, pmReserved.
        // Mask and monochrome BitMap headers, then icon-data handle.
        ...words(0, 0, size / 8, 0, 0, size, size),
        ...words(0, 0, size / 8, 0, 0, size, size),
        ...words(0, 0),
        ...mask,
        ...mask,
        // ColorTable header (four entries), then ColorSpecs.
        ...words(0, 0, 0, 3),
        ...words(0, 0xffff, 0xffff, 0xffff),
        ...words(1, 0xffff, 0, 0),
        ...words(2, 0, 0, 0xffff),
        ...words(3, 0xffff, 0xffff, 0),
        ...pixels,
    ]);
}

function pascalString(value: string): number[] {
    return [
        value.length,
        ...Array.from(value, character => character.charCodeAt(0)),
    ];
}

function words(...values: number[]): number[] {
    return values.flatMap(value => [(value >>> 8) & 0xff, value & 0xff]);
}

function fourCC(value: string): number[] {
    return Array.from(value, character => character.charCodeAt(0));
}

function sampledSound(): Uint8Array {
    const sampleRate = 16000;
    const frames = sampleRate * 1.5;
    const fadeFrames = sampleRate * 0.02;
    const samples = Uint8Array.from({length: frames}, (_, i) => {
        const envelope = Math.min(
            i / fadeFrames,
            (frames - 1 - i) / fadeFrames,
            1
        );
        return Math.round(
            128 + 48 * envelope * Math.sin((2 * Math.PI * 440 * i) / sampleRate)
        );
    });
    return Uint8Array.from([
        ...words(1, 1, 5, 0, 0, 1, 0x8051, 0, 0, 20),
        ...words(0, 0, 0, frames, sampleRate, 0, 0, 0, 0, 0),
        0,
        60,
        ...samples,
    ]);
}

/** MPW SysTypes.r, 'NFNT' (same layout as 'FONT'). */
function bitmapFont(): Uint8Array {
    // Five columns per letter, with the top pixel in the low bit.
    const letters = `
        7e0909097e 7f49494936 3e41414122 7f4141221c 7f49494941
        7f09090901 3e4141497a 7f0808087f 00417f4100 2040413f01
        7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e
        7f09090906 3e4151215e 7f09192946 2649494932 01017f0101
        3f4040403f 1f2040201f 7f2018207f 6314081463 0304780403
        6151494543 2054545478 7f48444438 3844444420 384444487f
        3854545418 087e090102 18a4a4a47c 7f08040478 00447d4000
        4080847d00 7f10284400 00417f4000 7c04180478 7c08040478
        3844444438 fc24242418 18242424fc 7c08040408 4854545420
        043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844
        1ca0a0a07c 4464544c44
    `
        .trim()
        .split(/\s+/);
    const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    const columns: number[] = [];
    const locations = [];
    const widths = [];
    const first = 32;
    const last = 122;
    for (let code = first; code <= last + 1; code++) {
        const char = String.fromCharCode(code);
        const glyph =
            code === last + 1
                ? "7f4141417f"
                : char === "."
                  ? "40"
                  : letters[characters.indexOf(char)];
        locations.push(columns.length);
        widths.push(char === " " ? 3 : glyph ? glyph.length / 2 + 1 : 0xffff);
        if (glyph) {
            for (let i = 0; i < glyph.length; i += 2)
                columns.push(parseInt(glyph.slice(i, i + 2), 16));
        }
    }
    locations.push(columns.length);
    const rowWords = Math.ceil(columns.length / 16);
    const bitmap = new Uint8Array(rowWords * 2 * 8);
    columns.forEach((column, x) => {
        for (let y = 0; y < 8; y++) {
            if (column & (1 << y))
                bitmap[y * rowWords * 2 + (x >> 3)] |= 0x80 >> (x & 7);
        }
    });
    // Five words remain in FontRec starting at owTLoc itself.
    const widthOffset = 5 + bitmap.length / 2 + locations.length;
    return Uint8Array.from([
        ...words(
            0x9000,
            first,
            last,
            6,
            0,
            -1,
            5,
            8,
            widthOffset,
            7,
            1,
            1,
            rowWords
        ),
        ...bitmap,
        ...words(...locations, ...widths, 0xffff),
    ]);
}

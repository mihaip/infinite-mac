import {BinaryReader, bytes, i16, u16} from "@/lib/binary";
import {Point, Rect} from "@/emulator/common/toolbox/quickdraw";
import {macRoman} from "@/emulator/common/toolbox/strings";
import {
    byteCount,
    type FieldReader,
    type FieldValue,
} from "@/emulator/common/toolbox/resources/fields";
import {
    decodeMonochromeBitmap,
    type DecodedBitmap,
} from "@/emulator/common/toolbox/bitmap-decoding";
import {pluralize} from "@/lib/strings";

/** Sources: Inside Macintosh: Operating System Utilities, System Error Handler,
 * pp. 2-16–2-20; Apple's BootAlerts.a and UserAlerts.a definition tables.
 */
export function readSystemErrorAlertTableFields(r: FieldReader): void {
    const count = r.read("Definition count", u16);
    const definitions = readDefinitions(r.peek(bytes(r.remaining)), count);
    identifyDefinitions(definitions);

    for (const [index, definition] of definitions.entries()) {
        const type = definition.kind && DEFINITION_TYPES[definition.kind];
        const label =
            index === 0 ? "Default alert" : (type?.label ?? "Definition");
        r.group(`${label} ${definition.id}`, () => {
            r.read("Definition ID", i16);
            const length = r.read("Data length", u16);
            return type
                ? type.readFields(r, length)
                : byteCount(r.read("Data", bytes(length), byteCount));
        });
    }
}

/** DSAT icon definitions contain a 32×32 monochrome bitmap after their bounds. */
export function decodeSystemErrorIcons({
    data,
}: {
    data: Uint8Array;
}): DecodedBitmap[] {
    const reader = new BinaryReader(data);
    const count = reader.u16();
    const definitions = readDefinitions(
        reader.bytes(data.length - reader.position),
        count
    );
    identifyDefinitions(definitions);
    return definitions
        .filter(definition => definition.kind === "icon")
        .map(definition =>
            decodeIcon(definition.data.subarray(Rect.byteLength))
        );
}

function readDefinitions(data: Uint8Array, count: number): Definition[] {
    const reader = new BinaryReader(data);
    const definitions: Definition[] = [];
    // System 1.0's DSAT 0 declares 19 definitions but contains only 17.
    for (let i = 0; i < count && reader.position < data.length; i++) {
        const id = reader.i16();
        const length = reader.u16();
        definitions.push({id, data: reader.bytes(length)});
    }
    return definitions;
}

function identifyDefinitions(definitions: Definition[]): void {
    const byId = new Map(
        definitions.map(definition => [definition.id, definition])
    );
    // DSAT has no type tags. Ten-byte bodies are alert candidates, but can also
    // be text or code. Resolve referring alerts first, independent of file order,
    // so their targets aren't interpreted as alerts in turn.
    const candidates = new Map(
        definitions
            .filter(
                (definition, index) =>
                    index === 0 || definition.data.length === ALERT_DATA_LENGTH
            )
            .map(definition => [
                definition,
                definitionReferences(definition, byId),
            ])
    );
    const identifyAlert = (definition: Definition) => {
        definition.kind = "alert";
        for (const [id, kind] of candidates.get(definition)!) {
            const target = byId.get(id);
            if (target && !target.kind) target.kind = kind;
        }
        candidates.delete(definition);
    };

    // Only the first definition's kind is guaranteed by the format.
    if (definitions.length) identifyAlert(definitions[0]);
    while (candidates.size) {
        for (const definition of candidates.keys()) {
            if (definition.kind) candidates.delete(definition);
        }
        const targets = new Set(
            [...candidates.values()].flatMap(references => [
                ...references.keys(),
            ])
        );
        const alerts = [...candidates.keys()].filter(
            definition => !targets.has(definition.id)
        );
        // A cycle cannot establish which untagged definition is the alert.
        // Leave those definitions opaque rather than inventing a layout.
        if (!alerts.length) break;
        for (const definition of alerts) identifyAlert(definition);
    }
}

function definitionReferences(
    {data}: Definition,
    byId: Map<number, Definition>
): Map<number, DefinitionKind> {
    const reader = new BinaryReader(data);
    const references = new Map<number, DefinitionKind>();
    const identify = (id: number, kind: DefinitionKind) => {
        if (id) references.set(id, kind);
    };
    identify(reader.i16(), "text");
    identify(reader.i16(), "text");
    identify(reader.i16(), "icon");
    identify(reader.i16(), "procedure");
    const buttons = reader.i16();
    if (!buttons) return references;

    // SysError uses the next button definition when a resume procedure exists.
    for (const id of [buttons, buttons + 1]) {
        identify(id, "buttons");
        const definition = byId.get(id);
        if (!definition || definition.data.length < u16.byteLength) continue;
        const buttonReader = new BinaryReader(definition.data);
        const count = buttonReader.u16();
        // This is still an alert candidate: an arbitrary code word might have
        // named a different kind of definition as its supposed button list.
        if (
            definition.data.length !==
            u16.byteLength + count * BUTTON_DATA_LENGTH
        )
            continue;
        for (let i = 0; i < count; i++) {
            identify(buttonReader.i16(), "title");
            buttonReader.read(Rect);
            identify(buttonReader.i16(), "procedure");
        }
    }
    return references;
}

function readAlertFields(r: FieldReader): string {
    const primary = r.read("Primary text ID", i16);
    const secondary = r.read("Secondary text ID", i16);
    r.read("Icon ID", i16);
    r.read("Procedure ID", i16);
    r.read("Buttons ID", i16);
    const textIds = [primary, secondary].filter(id => id !== 0);
    return textIds.length ? `Text ${textIds.join(", ")}` : "";
}

function readTextFields(r: FieldReader, length: number): string {
    r.read("Location", Point);
    const data = r.peek(bytes(length - Point.byteLength));
    const text = formatText(data).replaceAll("/", "\n");
    r.read("Text", bytes(data.length), () => text);
    return text;
}

function readIconFields(r: FieldReader): FieldValue {
    r.read("Bounds", Rect);
    const data = r.peek(bytes(ICON_BITMAP_BYTES));
    const preview = {value: byteCount(data), bitmap: decodeIcon(data)};
    r.read("Bitmap", bytes(ICON_BITMAP_BYTES), () => preview);
    return preview;
}

function readProcedureFields(r: FieldReader, length: number): string {
    return byteCount(r.read("Code", bytes(length), byteCount));
}

function readButtonFields(r: FieldReader): string {
    const count = r.read("Button count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Button ${i}`, () => {
            const title = r.read("Title ID", i16);
            r.read("Bounds", Rect);
            r.read("Procedure ID", i16);
            return `Title ${title}`;
        });
    }
    return `${count} ${pluralize(count, "button")}`;
}

function readTitleFields(r: FieldReader, length: number): string {
    return formatText(r.read("Title", bytes(length), formatText));
}

function formatText(data: Uint8Array): string {
    return macRoman.decode(data).split("\0", 1)[0].replace(/\r\n?/g, "\n");
}

function decodeIcon(data: Uint8Array): DecodedBitmap {
    return {
        width: ICON_SIZE,
        height: ICON_SIZE,
        rgba: decodeMonochromeBitmap(ICON_SIZE, ICON_SIZE, data),
    };
}

type DefinitionKind = keyof typeof DEFINITION_TYPES;
type Definition = {id: number; data: Uint8Array; kind?: DefinitionKind};

const ALERT_DATA_LENGTH = 10;
const BUTTON_DATA_LENGTH = i16.byteLength + Rect.byteLength + i16.byteLength;
const ICON_SIZE = 32;
const ICON_BITMAP_BYTES = (ICON_SIZE * ICON_SIZE) / 8;
const DEFINITION_TYPES = {
    alert: {label: "Alert", readFields: readAlertFields},
    text: {label: "Text", readFields: readTextFields},
    icon: {label: "Icon", readFields: readIconFields},
    procedure: {label: "Procedure", readFields: readProcedureFields},
    buttons: {label: "Buttons", readFields: readButtonFields},
    title: {label: "Button title", readFields: readTitleFields},
} satisfies Record<
    string,
    {
        label: string;
        readFields: (r: FieldReader, length: number) => string | FieldValue;
    }
>;

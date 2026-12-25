import {
    FieldReader,
    type ResourceField,
} from "@/emulator/common/toolbox/resource-fields";
import {formatByteSize} from "@/lib/strings";

export function registerResourceStructure(
    type: string,
    readFields: (reader: FieldReader) => void
): void {
    readFieldsByType.set(type, readFields);
}

export function hasResourceStructure({type}: {type: string}): boolean {
    return readFieldsByType.has(type);
}

export function resourceStructure({
    type,
    data,
}: {
    type: string;
    data: Uint8Array;
}): {fields: ResourceField[]; warning?: string} | undefined {
    const readFields = readFieldsByType.get(type);
    if (!readFields) {
        return undefined;
    }

    const reader = new FieldReader(data);
    const {fields} = reader;
    try {
        readFields(reader);
        if (reader.remaining) {
            return {
                fields,
                warning: `${formatByteSize(reader.remaining)} of trailing data. See Raw.`,
            };
        }
    } catch (error) {
        return {
            fields,
            warning: error instanceof Error ? error.message : String(error),
        };
    }
    return {fields};
}

const readFieldsByType = new Map<string, (reader: FieldReader) => void>();

import {
    FieldReader,
    type ResourceField,
} from "@/emulator/common/toolbox/resources/fields";
import {formatByteSize} from "@/lib/strings";

export function registerResourceStructure(
    type: string,
    readFields: ReadFields
): void {
    readFieldsByType.set(type, readFields);
}

export function hasResourceStructure({type}: {type: string}): boolean {
    return readFieldsByType.has(type);
}

export function resourceStructure({
    type,
    resourceId,
    data,
}: {
    type: string;
    resourceId: number;
    data: Uint8Array;
}): {fields: ResourceField[]; warning?: string} | undefined {
    const readFields = readFieldsByType.get(type);
    if (!readFields) {
        return undefined;
    }

    const reader = new FieldReader(data);
    const {fields} = reader;
    try {
        readFields(reader, resourceId);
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

const readFieldsByType = new Map<string, ReadFields>();

type ReadFields = (reader: FieldReader, resourceId: number) => void;

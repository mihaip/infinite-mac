import {bytes, u16} from "@/lib/binary";
import {type FieldReader} from "@/emulator/common/toolbox/resources/fields";

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'STR ' (pstring). */
export function readStringFields(reader: FieldReader): void {
    reader.string("Text");
}

/** Source: Components.r, type 'dlle' (null-terminated entry point name). */
export function readCStringFields(reader: FieldReader): void {
    const length = reader.peek(bytes(reader.remaining)).indexOf(0);
    reader.string("Text", length);
    reader.skipByte();
}

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'STR#' (StringArray). */
export function readStringListFields(reader: FieldReader): void {
    const count = reader.read("String count", u16);
    for (let index = 1; index <= count; index++) {
        reader.string(`String ${index}`);
    }
}

/** Sources: DatabaseAccess.r, type 'wstr'; ResEdit 2.1.3, TMPL 'PSAP'. */
export function readWordStringFields(reader: FieldReader): void {
    const length = reader.read("Text length", u16);
    reader.string("Text", length);
}

/** Source: ResEdit 2.1.3, TMPL 'POST' (zero-terminated Pascal string list). */
export function readPostScriptFields(reader: FieldReader): void {
    reader.read("String count", u16);
    for (let i = 1; reader.nextByte !== 0; i++) {
        reader.string(`Command ${i}`);
    }
    reader.skipByte();
}

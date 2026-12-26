import {i16, i32, u8, u16, u32} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    flags,
    hex,
    reference,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";
import {OSType} from "@/emulator/common/toolbox/fourcc";
import {pluralize} from "@/lib/strings";

/** Source: Finder.r (formerly Types.r), type 'BNDL', TypeArray and IDArray. */
export function readBundleFields(r: FieldReader): void {
    r.read("Signature", OSType);
    r.read("Version", i16);
    // Both array counts are stored one below the actual number of entries.
    const lastType = r.read("Resource type count", i16, value =>
        String(value + 1)
    );
    for (let i = 0; i <= lastType; i++) {
        r.group(`Resource type ${i + 1}`, () => {
            const type = r.read("Type", OSType);
            const lastMapping = r.read("Mapping count", i16, value =>
                String(value + 1)
            );
            const formatReference = reference(type);
            for (let j = 0; j <= lastMapping; j++) {
                r.group(`Mapping ${j + 1}`, () => {
                    const localId = r.read("Local ID", i16);
                    const resourceId = r.read("Resource", i16, formatReference);
                    return {
                        ...formatReference(resourceId),
                        value: `${localId} → ${type} ${resourceId}`,
                    };
                });
            }
            const count = lastMapping + 1;
            return `${type} · ${count} ${pluralize(count, "mapping")}`;
        });
    }
}

/** Source: Finder.r (formerly Types.r), type 'FREF'. */
export function readFileReferenceFields(r: FieldReader): void {
    r.read("File type", OSType);
    r.read("Local icon ID", i16);
    r.string("Filename");
}

/** Source: Folders.r (formerly SysTypes.r), type 'fld#'. */
export function readFolderListFields(r: FieldReader): void {
    for (let i = 1; r.remaining; i++) {
        r.group(`Folder ${i}`, () => {
            r.read("Folder type", OSType);
            r.read("Version", u16);
            r.read("Length high byte", u8);
            const name = r.string("Name");
            r.alignToWord();
            return name;
        });
    }
}

/** Source: Finder.r (formerly SysTypes.r), type 'nrct'. */
export function readRectangleListFields(r: FieldReader): void {
    const count = r.read("Rectangle count", u16);
    for (let i = 1; i <= count; i++) r.read(`Rectangle ${i}`, Rect);
}

/** Source: ResEdit 2.1.3, TMPL 'errs'. */
export function readErrorStringFields(r: FieldReader): void {
    for (let i = 1; r.remaining; i++) {
        r.group(`Range ${i}`, () => {
            const min = r.read("Minimum error", i16);
            const max = r.read("Maximum error", i16);
            r.read("String", i16, reference("STR "));
            return `${min}–${max}`;
        });
    }
}

/** Source: Balloons.r (formerly BalloonTypes.r), type 'hwin'. */
export function readWindowHelpFields(r: FieldReader): void {
    r.read("Help version", u16);
    r.read("Options", u32, flags(HELP_OPTIONS));
    const count = r.read("Window count", u16);
    for (let i = 1; i <= count; i++) {
        r.group(`Window ${i}`, () => {
            r.read("Help resource ID", i16);
            r.read("Help resource type", OSType);
            r.read("Comparison length", u16);
            const title = r.string("Window title");
            r.alignToWord();
            return title;
        });
    }
}

/** Source: Editions.h, SectionRecord; ResEdit 2.1.3, TMPL 'sect'. */
export function readSectionFields(r: FieldReader): void {
    r.read("Version", u8);
    r.read("Kind", u8);
    r.read("Update mode", u16);
    r.read("Modification date", u32);
    r.read("Section ID", i32);
    r.read("Reference constant", u32, hex);
    r.read("Alias handle", u32, hex);
    r.read("Subpart", i32);
    r.read("Next section", u32, hex);
    r.read("Control block", u32, hex);
    r.read("Edition reference", u32, hex);
}

// Balloons.h, Help Manager resource option masks (hm*Mask).
const HELP_OPTIONS: Record<number, string> = {
    0x01: "Resource IDs relative to desk accessory driver",
    0x02: "Window-relative coordinates",
    0x04: "Draw without a window and restore covered pixels",
    0x08: "Use a window and restore covered pixels",
    0x10: "Match anywhere in window title",
};

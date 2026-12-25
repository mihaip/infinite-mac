import {bytes, i8, i16, u8, u16, u32, struct} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    byteCount,
    hex,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";

/** Source: ResEdit 2.1.3, RMAP 'PREC'; other IDs can hold PostScript data. */
export function readPrinterResourceFields(
    r: FieldReader,
    resourceId: number
): void {
    switch (resourceId) {
        case 0:
        case 1:
            readPrintRecordFields(r);
            break;
        case 3:
        case 4:
            readPaperButtonFields(r);
            break;
        default:
            r.read("Data", bytes(r.remaining), byteCount);
    }
}

/** Sources: Printing.h, TPrint and its subrecords; ResEdit 2.1.3, TMPL 'PRC0'. */
export function readPrintRecordFields(r: FieldReader): void {
    r.read("Printing version", i16);
    r.read("Printer information", PrintInfo);
    r.read("Paper rectangle", Rect);
    r.read("Print style", PrintStyle);
    r.read("Print-time information", PrintInfo);
    r.read("Extended information", PrintExtendedInfo);
    r.read("Print job", PrintJob);
    r.read("Private data", bytes(38), byteCount);
}

/** Source: ResEdit 2.1.3, TMPL 'PRC3' (six paper buttons). */
export function readPaperButtonFields(r: FieldReader): void {
    r.read("Button count", u16);
    for (let i = 1; i <= PAPER_BUTTON_SLOTS; i++) {
        r.read(`Button ${i} dimensions`, PaperDimensions);
    }
    for (let i = 1; i <= PAPER_BUTTON_SLOTS; i++) r.string(`Button ${i} name`);
    if (r.remaining) r.read("Private data", bytes(r.remaining), byteCount);
}

/** Source: ResEdit 2.1.3, TMPL 'PAPA'. */
export function readPrinterAddressFields(r: FieldReader): void {
    r.string("Name");
    r.string("Type");
    r.string("Zone");
    r.read("Address block", u32, hex);
    if (r.remaining) r.read("Private data", bytes(r.remaining), byteCount);
}

const PrintInfo = struct({
    device: i16,
    verticalResolution: i16,
    horizontalResolution: i16,
    page: Rect,
});
const PrintStyle = struct({
    device: u16,
    pageHeight: i16,
    pageWidth: i16,
    port: i8,
    feed: i8,
});
const PrintExtendedInfo = struct({
    rowBytes: i16,
    bandHeight: i16,
    bandWidth: i16,
    deviceBytes: i16,
    bands: i16,
    patternScale: i8,
    underlineThickness: i8,
    underlineOffset: i8,
    underlineShadow: i8,
    scan: i8,
    reserved: i8,
});
const PrintJob = struct({
    firstPage: i16,
    lastPage: i16,
    copies: i16,
    documentLoop: i8,
    fromUser: u8,
    idleProcedure: u32,
    filenamePointer: u32,
    fileVolume: i16,
    fileVersion: i8,
    reserved: i8,
});
const PaperDimensions = struct({height: i16, width: i16});
const PAPER_BUTTON_SLOTS = 6;

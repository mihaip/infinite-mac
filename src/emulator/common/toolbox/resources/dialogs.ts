import {bytes, i16, u8, u16, u32} from "@/lib/binary";
import {Rect} from "@/emulator/common/toolbox/quickdraw";
import {
    type FieldReader,
    type ResourceReference,
    hex,
    reference,
} from "@/emulator/common/toolbox/resources/fields";
import {
    readPositioning,
    readWindowFields,
} from "@/emulator/common/toolbox/resources/windows";

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'ALRT'. */
export function readAlertFields(r: FieldReader): void {
    r.read("Bounds", Rect);
    r.read("Item list", i16, reference("DITL"));
    r.read("Stage flags", u16, hex);
    readPositioning(r);
}

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'DLOG'. */
export function readDialogFields(r: FieldReader): void {
    readWindowFields(r);
    r.read("Item list", i16, reference("DITL"));
    r.string("Title");
    readPositioning(r);
}

/** Source: Apple's MPW Interfaces/RIncludes/Types.r, type 'DITL' (DITLarray). */
export function readDialogItemListFields(r: FieldReader): void {
    const last = r.read("Item count minus one", i16);
    for (let i = 0; i <= last; i++) {
        r.group(`Item ${i + 1}`, () => readDialogItem(r));
    }
}

function readDialogItem(r: FieldReader): {
    value: string;
    reference?: ResourceReference;
} {
    r.read("Reserved handle", u32, hex);
    r.read("Bounds", Rect);
    const raw = r.read("Item type", u8);
    const definition = DIALOG_ITEM_DEFS[raw & ~ITEM_DISABLED];
    const length = r.read("Data length", u8);
    let text = "";
    let resourceReference: ResourceReference | undefined;
    if (definition?.resourceType) {
        const {resourceType} = definition;
        const id = r.read("Resource", i16, reference(resourceType));
        resourceReference = {type: resourceType, resourceId: id};
        text = `${resourceType} ${id}`;
    } else if (definition?.hasText) {
        text = r.string("Text", length);
    } else if (length) {
        r.read("Data", bytes(length), data => Array.from(data, hex).join(" "));
    }
    r.alignToWord();
    const label = definition?.label ?? "Unknown";
    const disabledSuffix = raw & ITEM_DISABLED ? " (disabled)" : "";
    const textSuffix = text ? ` · ${text}` : "";
    return {
        value: `${label}${disabledSuffix}${textSuffix}`,
        reference: resourceReference,
    };
}

// Types.r's 'DITL' cases encode the kind in seven bits and disabled in bit 7.
const ITEM_DISABLED = 0x80;
const DIALOG_ITEM_DEFS: Record<
    number,
    {label: string; resourceType?: string; hasText?: boolean}
> = {
    0: {label: "User item"},
    1: {label: "Help item"},
    4: {label: "Button", hasText: true},
    5: {label: "Checkbox", hasText: true},
    6: {label: "Radio button", hasText: true},
    7: {label: "Control", resourceType: "CNTL"},
    8: {label: "Static text", hasText: true},
    16: {label: "Editable text", hasText: true},
    32: {label: "Icon", resourceType: "ICON"},
    64: {label: "Picture", resourceType: "PICT"},
};

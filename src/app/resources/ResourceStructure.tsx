import {useMemo, type CSSProperties} from "react";
import {Inset} from "@/controls/Inset";
import {DisclosureTriangle} from "@/controls/DisclosureTriangle";
import {Clickable} from "@/controls/Clickable";
import {ByteOffset} from "@/controls/ByteOffset";
import {
    type ResourceField,
    type ResourceReference,
} from "@/emulator/common/toolbox/resources/fields";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {useRelatedResource} from "@/app/resources/useResourcesContext";
import {
    ResourceThumbnail,
    ResourcePreviewBitmap,
} from "@/app/resources/ResourcePreview";
import {
    BITMAP_FONT_TYPES,
    readBitmapFontFields,
} from "@/emulator/common/toolbox/resources/bitmap-fonts";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
import {
    type ResourceSources,
    withSystemFallback,
} from "@/emulator/ui/resource-events";
import {ResourceLink} from "@/app/resources/ResourceLink";
import {registerResourceStructure} from "@/emulator/ui/resource-structure";
import {
    hasResourceBitmapPreview,
    generateBitmapImage,
} from "@/emulator/ui/resource-preview";
import {
    readCicnFields,
    iconFamilyTypes,
} from "@/emulator/common/toolbox/resources/icons";
import {readDriverFields} from "@/emulator/common/toolbox/resources/drivers";
import {readCodeFields} from "@/emulator/common/toolbox/resources/code";
import {readSoundFields} from "@/emulator/common/toolbox/resources/sounds";
import {readSystemErrorAlertTableFields} from "@/emulator/common/toolbox/resources/system-errors";
import {
    readComponentFields,
    readComponentAliasFields,
    readComponentDependencyFields,
    readComponentLoadOrderFields,
    readComponentResourceMapFields,
} from "@/emulator/common/toolbox/resources/components";
import {
    readMenuFields,
    readMenuBarFields,
} from "@/emulator/common/toolbox/resources/menus";
import {
    readAlertFields,
    readDialogFields,
    readDialogItemListFields,
} from "@/emulator/common/toolbox/resources/dialogs";
import {readWindowResourceFields} from "@/emulator/common/toolbox/resources/windows";
import {
    readControlFields,
    readToolPaletteFields,
} from "@/emulator/common/toolbox/resources/controls";
import {
    readCursorFields,
    readAnimatedCursorFields,
} from "@/emulator/common/toolbox/resources/cursors";
import {
    readStringFields,
    readStringListFields,
    readWordStringFields,
    readPostScriptFields,
    readCStringFields,
} from "@/emulator/common/toolbox/resources/strings";
import {
    readVersionFields,
    readApplicationSizeFields,
    readCodeFragmentFields,
    readDesktopApplicationFields,
    readSignatureFields,
} from "@/emulator/common/toolbox/resources/applications";
import {
    readColorTableFields,
    readPaletteFields,
} from "@/emulator/common/toolbox/resources/colors";
import {
    readFontFamilyFields,
    readFontInfoFields,
    readFontListFields,
    readReservedFontFamilyFields,
    readFontWidthFields,
    readReservedFontFields,
    readFontDirectoryFields,
} from "@/emulator/common/toolbox/resources/fonts";
import {
    readFileReferenceFields,
    readBundleFields,
    readFolderListFields,
    readRectangleListFields,
    readErrorStringFields,
    readWindowHelpFields,
    readSectionFields,
} from "@/emulator/common/toolbox/resources/finder";
import {
    readInternationalFields,
    readInternationalNumberFields,
    readInternationalDateFields,
    readScriptBundleFields,
    readInternationalConfigurationFields,
    readKeyboardRemappingFields,
    readShortDatePreferenceFields,
    readCityListFields,
} from "@/emulator/common/toolbox/resources/international";
import {
    readPrinterResourceFields,
    readPrintRecordFields,
    readPaperButtonFields,
    readPrinterAddressFields,
} from "@/emulator/common/toolbox/resources/printing";
import {
    readBootBlockAtomFields,
    readInstallerMachineFields,
    readFileAtomFields,
    readInstallerFileFields,
    readInstallerPackageFields,
    readResourceAtomFields,
    readInstallerScriptFields,
    readInstallerCommentFields,
} from "@/emulator/common/toolbox/resources/installer";
import {
    readROMOverrideFields,
    readScreenFields,
    readMouseScalingFields,
    readPPCConfigurationFields,
    readQueryFields,
} from "@/emulator/common/toolbox/resources/system";
import {formatByteSize} from "@/lib/strings";
import "@/app/resources/ResourceStructure.css";

export function ResourceStructure({
    event,
    fields,
    warning,
}: {
    event: ResourceLoadEvent;
    fields: ResourceField[];
    warning?: string;
}) {
    return (
        <Inset flush className="ResourceStructure">
            {warning && (
                <div className="ResourceStructure-Warning">{warning}</div>
            )}
            <ResourceFields event={event} fields={fields} depth={0} />
        </Inset>
    );
}

function ResourceFields({
    event,
    fields,
    depth,
}: {
    event: ResourceLoadEvent;
    fields: ResourceField[];
    depth: number;
}) {
    const selectBytes = useResourceByteSelection();
    return (
        <div
            className="ResourceStructure-Fields"
            style={{"--indent": `${depth * 16}px`} as CSSProperties}>
            {fields.map(
                (
                    {
                        name,
                        value,
                        color,
                        reference,
                        bitmap,
                        offset,
                        length,
                        children,
                    },
                    index
                ) => {
                    const link = reference && fieldLink(event, reference);
                    const row = (
                        <Clickable
                            key={index}
                            tagName="div"
                            className="ResourceStructure-Field"
                            onClick={
                                length
                                    ? event => {
                                          event.preventDefault();
                                          selectBytes(offset, length);
                                      }
                                    : undefined
                            }
                            title={`Byte ${offset} · ${formatByteSize(length)}`}>
                            <ByteOffset offset={offset} />
                            <strong>{name}</strong>
                            <span className="ResourceStructure-Value">
                                <span>
                                    {link ? (
                                        <ResourceLink {...link}>
                                            {value}
                                        </ResourceLink>
                                    ) : (
                                        value
                                    )}
                                </span>
                                {color && (
                                    <span
                                        className="ResourceStructure-Color"
                                        style={{backgroundColor: color}}
                                    />
                                )}
                                {bitmap && (
                                    <ResourceFieldBitmapPreview
                                        bitmap={bitmap}
                                        name={name}
                                        small={children !== undefined}
                                    />
                                )}
                                {link &&
                                    hasResourceBitmapPreview(reference) && (
                                        <ResourceReferencePreview
                                            origin={link.origin}
                                            reference={reference}
                                            small={children !== undefined}
                                        />
                                    )}
                            </span>
                        </Clickable>
                    );
                    return children ? (
                        <DisclosureTriangle
                            key={index}
                            className="ResourceStructure-Disclosure"
                            open={value === undefined}
                            summary={row}>
                            <ResourceFields
                                event={event}
                                fields={children}
                                depth={depth + 1}
                            />
                        </DisclosureTriangle>
                    ) : (
                        row
                    );
                }
            )}
        </div>
    );
}

function fieldLink(origin: ResourceLoadEvent, reference: ResourceReference) {
    const {type, resourceId} = reference;
    if (
        origin.type === "DITL" &&
        type === "ICON" &&
        STANDARD_ALERT_ICON_IDS.has(resourceId)
    ) {
        // A local cicn takes precedence over a System ICON. Within a file,
        // link to the named ICON and prefer its color variant for the preview.
        return {
            origin: withSystemFallback(origin),
            reference: {type: ["ICON", "cicn"], resourceId},
        };
    }
    if (
        (origin.type === "acur" || origin.type === "TOOL") &&
        type === "CURS" &&
        STANDARD_CURSOR_IDS.has(resourceId)
    ) {
        return {origin: withSystemFallback(origin), reference};
    }
    if (FONT_TYPES.has(type)) {
        const types =
            origin.type === "FOND" && type === "NFNT"
                ? BITMAP_FONT_TYPES
                : type;
        return {
            origin: withSystemFallback(origin),
            reference: {type: types, resourceId},
        };
    }
    return {origin, reference};
}

// MPW Dialogs.h: stopIcon, noteIcon, cautionIcon.
const STANDARD_ALERT_ICON_IDS = new Set([0, 1, 2]);
// MPW ToolUtils.h: iBeamCursor, crossCursor, plusCursor, watchCursor.
const STANDARD_CURSOR_IDS = new Set([1, 2, 3, 4]);
const FONT_TYPES = new Set(["FOND", "sfnt", ...BITMAP_FONT_TYPES]);

function ResourceFieldBitmapPreview({
    bitmap,
    name,
    small,
}: {
    bitmap: DecodedBitmap;
    name: string;
    small: boolean;
}) {
    const image = useMemo(() => generateBitmapImage(bitmap), [bitmap]);
    return (
        <span className="ResourceStructure-Bitmap">
            <ResourcePreviewBitmap
                image={image}
                alt={name}
                thumbnail={small ? 16 : 32}
            />
        </span>
    );
}

function ResourceReferencePreview({
    origin,
    reference,
    small,
}: {
    origin: ResourceSources;
    reference: ResourceReference;
    small: boolean;
}) {
    // Inside Macintosh: Macintosh Toolbox Essentials, Finder Interface.
    // Dialogs prefer cicn to ICON. BNDL entries can refer to a whole icon
    // family via ICN#, so prefer the best color member at the requested size.
    const {type, resourceId} = reference;
    const candidates =
        type === "ICON" ? ["cicn", "ICON"] : iconFamilyTypes(type, small);
    const resource = useRelatedResource(origin, candidates, resourceId);
    if (!resource) return null;

    return <ResourceThumbnail event={resource} size={small ? 16 : 32} />;
}

registerResourceStructure("ALRT", readAlertFields);
registerResourceStructure("BNDL", readBundleFields);
registerResourceStructure("CNTL", readControlFields);
registerResourceStructure("CODE", readCodeFields);
registerResourceStructure("CURS", readCursorFields);
registerResourceStructure("DITL", readDialogItemListFields);
registerResourceStructure("DLOG", readDialogFields);
registerResourceStructure("DSAT", readSystemErrorAlertTableFields);
registerResourceStructure("MBAR", readMenuBarFields);
registerResourceStructure("MENU", readMenuFields);
registerResourceStructure("STR ", readStringFields);
registerResourceStructure("STR#", readStringListFields);
registerResourceStructure("WIND", readWindowResourceFields);
registerResourceStructure("cicn", readCicnFields);
registerResourceStructure("snd ", readSoundFields);

registerResourceStructure("thng", readComponentFields);
registerResourceStructure("thga", readComponentAliasFields);
registerResourceStructure("thnd", readComponentDependencyFields);
registerResourceStructure("thn#", readComponentLoadOrderFields);
registerResourceStructure("thnr", readComponentResourceMapFields);
registerResourceStructure("thar", readComponentResourceMapFields);
// Components.r's 'strn' and 'stri' contain a single Pascal string.
registerResourceStructure("strn", readStringFields);
registerResourceStructure("stri", readStringFields);
registerResourceStructure("dlle", readCStringFields);

registerResourceStructure("vers", readVersionFields);
registerResourceStructure("SIZE", readApplicationSizeFields);
registerResourceStructure("cfrg", readCodeFragmentFields);
for (const type of BITMAP_FONT_TYPES) {
    registerResourceStructure(type, readBitmapFontFields);
}
registerResourceStructure("finf", readFontInfoFields);
registerResourceStructure("flst", readFontListFields);
registerResourceStructure("resf", readReservedFontFamilyFields);
registerResourceStructure("FOND", readFontFamilyFields);
registerResourceStructure("FREF", readFileReferenceFields);
registerResourceStructure("FDIR", readFontDirectoryFields);
registerResourceStructure("FRSV", readReservedFontFields);
registerResourceStructure("FWID", readFontWidthFields);
registerResourceStructure("acur", readAnimatedCursorFields);
for (const type of ["actb", "cctb", "clut", "dctb", "fctb", "wctb"]) {
    registerResourceStructure(type, readColorTableFields);
}
registerResourceStructure("pltt", readPaletteFields);
registerResourceStructure("INTL", readInternationalFields);
registerResourceStructure("ITL1", readShortDatePreferenceFields);
// ResEdit 2.1.3's TMPL 'KBDN' contains a single Pascal string.
registerResourceStructure("KBDN", readStringFields);
registerResourceStructure("itl0", readInternationalNumberFields);
registerResourceStructure("itl1", readInternationalDateFields);
registerResourceStructure("itlb", readScriptBundleFields);
registerResourceStructure("itlc", readInternationalConfigurationFields);
registerResourceStructure("itlk", readKeyboardRemappingFields);
registerResourceStructure("PAPA", readPrinterAddressFields);
registerResourceStructure("POST", readPostScriptFields);
registerResourceStructure("PRC0", readPrintRecordFields);
registerResourceStructure("PRC3", readPaperButtonFields);
registerResourceStructure("PREC", readPrinterResourceFields);
registerResourceStructure("PSAP", readWordStringFields);
registerResourceStructure("inbb", readBootBlockAtomFields);
registerResourceStructure("indm", readInstallerMachineFields);
registerResourceStructure("infa", readFileAtomFields);
registerResourceStructure("infs", readInstallerFileFields);
registerResourceStructure("inpk", readInstallerPackageFields);
registerResourceStructure("inra", readResourceAtomFields);
registerResourceStructure("insc", readInstallerScriptFields);
registerResourceStructure("APPL", readDesktopApplicationFields);
registerResourceStructure("DRVR", readDriverFields);
registerResourceStructure("SIGN", readSignatureFields);
registerResourceStructure("TOOL", readToolPaletteFields);
// ResEdit 2.1.3's RMAP resources map both types to its Pascal-string editor.
registerResourceStructure("FCMT", readStringFields);
registerResourceStructure("MACS", readStringFields);
registerResourceStructure("CTY#", readCityListFields);
registerResourceStructure("errs", readErrorStringFields);
registerResourceStructure("fld#", readFolderListFields);
registerResourceStructure("hwin", readWindowHelpFields);
registerResourceStructure("icmt", readInstallerCommentFields);
registerResourceStructure("mcky", readMouseScalingFields);
registerResourceStructure("nrct", readRectangleListFields);
registerResourceStructure("ppcc", readPPCConfigurationFields);
registerResourceStructure("qrsc", readQueryFields);
registerResourceStructure("ROv#", readROMOverrideFields);
registerResourceStructure("scrn", readScreenFields);
registerResourceStructure("sect", readSectionFields);
registerResourceStructure("wstr", readWordStringFields);

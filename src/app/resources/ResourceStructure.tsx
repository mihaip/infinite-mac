import {useMemo, useSyncExternalStore, type CSSProperties} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {DisclosureTriangle} from "@/controls/DisclosureTriangle";
import {Clickable} from "@/controls/Clickable";
import {ByteOffset} from "@/controls/ByteOffset";
import {
    type ResourceField,
    type ResourceReference,
} from "@/emulator/common/toolbox/resources/fields";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceEventsStore} from "@/emulator/ui/resource-events";
import {
    ResourceThumbnail,
    ResourcePreviewBitmap,
} from "@/app/resources/ResourcePreview";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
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
import "@/controls/Input.css";
import "@/app/resources/ResourceStructure.css";

export function ResourceStructure({
    fields,
    warning,
    event,
    store,
}: {
    fields: ResourceField[];
    warning?: string;
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
}) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames(
                "ResourceStructure",
                "Input",
                "Input-Flush",
                `Input-${appearance}`
            )}>
            {warning && (
                <div className="ResourceStructure-Warning">{warning}</div>
            )}
            <ResourceFields
                fields={fields}
                event={event}
                store={store}
                depth={0}
            />
        </div>
    );
}

function ResourceFields({
    fields,
    event,
    store,
    depth,
}: {
    fields: ResourceField[];
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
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
                                    {reference ? (
                                        <ResourceLink reference={reference}>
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
                                {reference &&
                                    hasResourceBitmapPreview(reference) && (
                                        <ResourceReferencePreview
                                            reference={reference}
                                            event={event}
                                            store={store}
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
                                fields={children}
                                event={event}
                                store={store}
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
    reference,
    event,
    store,
    small,
}: {
    reference: ResourceReference;
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
    small: boolean;
}) {
    const resource = useSyncExternalStore(store.subscribe, () => {
        const {type, resourceId} = reference;
        const candidates =
            type === "ICON"
                ? // Per Inside Macintosh: Macintosh Toolbox Essentials, Finder Interface,
                  // dialogs and menus prefer a cicn with the same ID as the
                  // referenced ICON.
                  ["cicn", "ICON"]
                : // And the same thing for BNDL resources that ostensibly
                  // reference/ ICN# but the color version is preferred.
                  iconFamilyTypes(type, small);
        for (const candidate of candidates) {
            const resource = store.findResource(event, candidate, resourceId);
            if (resource) return resource;
        }
    });
    return resource ? (
        <ResourceThumbnail
            event={resource}
            store={store}
            size={small ? 16 : 32}
        />
    ) : null;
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

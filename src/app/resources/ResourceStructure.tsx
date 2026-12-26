import {type CSSProperties} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {DisclosureTriangle} from "@/controls/DisclosureTriangle";
import {ByteOffset} from "@/controls/ByteOffset";
import {type ResourceField} from "@/emulator/common/toolbox/resources/fields";
import {registerResourceStructure} from "@/emulator/ui/resource-structure";
import {readCicnFields} from "@/emulator/common/toolbox/resources/icons";
import {readCodeFields} from "@/emulator/common/toolbox/resources/code";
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
} from "@/emulator/common/toolbox/resources/strings";
import {
    readVersionFields,
    readApplicationSizeFields,
    readCodeFragmentFields,
    readDesktopApplicationFields,
    readSignatureFields,
    readDriverFields,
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
    onSelect,
}: {
    fields: ResourceField[];
    warning?: string;
    onSelect: (offset: number, length: number) => void;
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
            <ResourceFields fields={fields} onSelect={onSelect} depth={0} />
        </div>
    );
}

function ResourceFields({
    fields,
    onSelect,
    depth,
}: {
    fields: ResourceField[];
    onSelect: (offset: number, length: number) => void;
    depth: number;
}) {
    return (
        <div style={{"--indent": `${depth * 16}px`} as CSSProperties}>
            {fields.map(
                ({name, value, color, offset, length, children}, index) => {
                    const row = (
                        <button
                            key={index}
                            className="ResourceStructure-Field"
                            disabled={!length}
                            onClick={() => onSelect(offset, length)}
                            title={`Byte ${offset} · ${formatByteSize(length)}`}>
                            <ByteOffset offset={offset} />
                            <strong>{name}</strong>
                            <span className="ResourceStructure-Value">
                                <span>{value}</span>
                                {color && (
                                    <span
                                        className="ResourceStructure-Color"
                                        style={{backgroundColor: color}}
                                    />
                                )}
                            </span>
                        </button>
                    );
                    return children ? (
                        <DisclosureTriangle
                            key={index}
                            className="ResourceStructure-Disclosure"
                            open={value === undefined}
                            summary={row}>
                            <ResourceFields
                                fields={children}
                                onSelect={onSelect}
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

registerResourceStructure("ALRT", readAlertFields);
registerResourceStructure("CNTL", readControlFields);
registerResourceStructure("CODE", readCodeFields);
registerResourceStructure("CURS", readCursorFields);
registerResourceStructure("DITL", readDialogItemListFields);
registerResourceStructure("DLOG", readDialogFields);
registerResourceStructure("MBAR", readMenuBarFields);
registerResourceStructure("MENU", readMenuFields);
registerResourceStructure("STR ", readStringFields);
registerResourceStructure("STR#", readStringListFields);
registerResourceStructure("WIND", readWindowResourceFields);
registerResourceStructure("cicn", readCicnFields);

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

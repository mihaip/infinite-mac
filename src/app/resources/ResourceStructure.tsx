import {type CSSProperties} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {DisclosureTriangle} from "@/controls/DisclosureTriangle";
import {ByteOffset} from "@/controls/ByteOffset";
import {type ResourceField} from "@/emulator/common/toolbox/resource-fields";
import {registerResourceStructure} from "@/emulator/ui/resource-structure";
import {readCicnFields} from "@/emulator/common/toolbox/icons";
import {
    readMenuFields,
    readMenuBarFields,
} from "@/emulator/common/toolbox/menus";
import {
    readAlertFields,
    readDialogFields,
    readDialogItemListFields,
} from "@/emulator/common/toolbox/dialogs";
import {readWindowResourceFields} from "@/emulator/common/toolbox/windows";
import {readControlFields} from "@/emulator/common/toolbox/controls";
import {readCursorFields} from "@/emulator/common/toolbox/cursors";
import {
    readStringFields,
    readStringListFields,
} from "@/emulator/common/toolbox/strings";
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
registerResourceStructure("CURS", readCursorFields);
registerResourceStructure("DITL", readDialogItemListFields);
registerResourceStructure("DLOG", readDialogFields);
registerResourceStructure("MBAR", readMenuBarFields);
registerResourceStructure("MENU", readMenuFields);
registerResourceStructure("STR ", readStringFields);
registerResourceStructure("STR#", readStringListFields);
registerResourceStructure("WIND", readWindowResourceFields);
registerResourceStructure("cicn", readCicnFields);

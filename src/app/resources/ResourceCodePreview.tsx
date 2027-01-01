import {useLayoutEffect, useMemo, useState, type RefCallback} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {Clickable} from "@/controls/Clickable";
import {ResourceLink} from "@/app/resources/ResourceLink";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
import {useRelatedResource} from "@/app/resources/useResourcesContext";
import {Select} from "@/controls/Select";
import {ByteOffset} from "@/controls/ByteOffset";
import {FixedHeightRows, useFixedHeightRows} from "@/controls/FixedHeightRows";
import {lowerBound} from "@/lib/arrays";
import {bytesToHexText} from "@/lib/strings";
import {assemblyListing, branchLabel, trapComment} from "@/disasm/assembly";
import {
    disassemble68k,
    type Disassembly,
    type DisassemblyInput,
    type DisassemblyRow,
} from "@/disasm/disasm";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    jumpTableDisplacement,
    resolveCodeResourceId,
} from "@/emulator/common/toolbox/resources/code";
import {type ResourceReactPreview} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceCodePreview.css";

export function createCodePreview(
    event: ResourceLoadEvent,
    getSegment: (data: Uint8Array) => DisassemblyInput = data => ({
        data,
        offset: 0,
    })
): ResourceReactPreview {
    let disassembly: Disassembly | undefined;
    function getDisassembly(signal?: AbortSignal) {
        if (disassembly) return disassembly;
        const result = disassemble68k(getSegment(event.data), signal);
        if (result instanceof Promise) {
            return result.then(value => (disassembly = value));
        }
        return (disassembly = result);
    }
    return {
        element: (
            <ResourceCodePreview
                key={event.id}
                event={event}
                getDisassembly={getDisassembly}
            />
        ),
        download: {
            label: "Disassembly",
            extension: "s",
            async getBlob() {
                return assemblyListing(await getDisassembly(), event.data);
            },
        },
    };
}

type GetDisassembly = (
    signal?: AbortSignal
) => Disassembly | Promise<Disassembly>;

function ResourceCodePreview({
    event,
    getDisassembly,
}: {
    event: ResourceLoadEvent;
    getDisassembly: GetDisassembly;
}) {
    const result = useDisassembly(event, getDisassembly);
    if (!result) return <div>Disassembling…</div>;
    if (typeof result === "string") return <div>{result}</div>;
    if (!result.length) return <div>No machine code</div>;
    return <DisassemblyView disassembly={result} event={event} />;
}

function DisassemblyView({
    disassembly,
    event,
}: {
    disassembly: Disassembly;
    event: ResourceLoadEvent;
}) {
    const appearance = useAppearance();
    const preview = useMemo(
        () => createPreviewLines(disassembly),
        [disassembly]
    );
    const {scrollerRef, rows, layout, scale} = useFixedHeightRows({
        items: preview,
        rowHeight: ROW_HEIGHT,
    });
    const lines = useMemo(() => {
        try {
            return rows.map(index => preview.lineAt(index));
        } catch (error) {
            console.error("Could not disassemble rows", rows, error);
            return null;
        }
    }, [preview, rows]);
    const [pendingTarget, setPendingTarget] = useState<number>();

    function jumpToOffset(target: number) {
        const index = preview.lineIndexAt(target);
        if (index < 0) return;

        setPendingTarget(target);
        scrollerRef.current!.scrollTop = Math.floor(
            (index * ROW_HEIGHT) / scale
        );
    }

    // The destination may not mount until the virtual window has scrolled.
    // Focus the row once to highlight it without moving the label out of view.
    function focusTarget(row: HTMLDivElement | null) {
        if (!row) return;
        row.focus({preventScroll: true});
        setPendingTarget(undefined);
    }

    return (
        <div
            className={classNames(
                "ResourceCodePreview",
                "Input",
                "Input-Flush",
                `Input-${appearance}`
            )}
            ref={scrollerRef}
            tabIndex={0}>
            {lines ? (
                <FixedHeightRows
                    className="ResourceCodePreview-Rows"
                    layout={layout}>
                    {lines.map(row => {
                        if ("labelOffset" in row) {
                            return (
                                <LabelRow
                                    key={`label-${row.labelOffset}`}
                                    offset={row.labelOffset}
                                    disassembly={disassembly}
                                    onJump={jumpToOffset}
                                />
                            );
                        }

                        return (
                            <InstructionRow
                                key={row.offset}
                                row={row}
                                event={event}
                                disassembly={disassembly}
                                onJump={jumpToOffset}
                                targetRef={
                                    pendingTarget === row.offset
                                        ? focusTarget
                                        : undefined
                                }
                            />
                        );
                    })}
                </FixedHeightRows>
            ) : (
                <div>Could not disassemble this resource.</div>
            )}
        </div>
    );
}

function LabelRow({
    offset,
    disassembly,
    onJump,
}: {
    offset: number;
    disassembly: Disassembly;
    onJump: (offset: number) => void;
}) {
    const references = useMemo(
        () => disassembly.referencesTo(offset),
        [disassembly, offset]
    );
    const names = disassembly.entryPoints.get(offset);
    const label = names ? names.join(" / ") : branchLabel(disassembly, offset);
    return (
        <div className="ResourceCodePreview-Label" style={{height: ROW_HEIGHT}}>
            {label}:
            {references.length > 0 && (
                <Select
                    className="ResourceCodePreview-References"
                    noLabel
                    title="Referenced by"
                    value=""
                    onChange={event =>
                        onJump(Number(event.currentTarget.value))
                    }>
                    <option value="" disabled>
                        Referenced by
                    </option>
                    {references.map(source => (
                        <option key={source} value={source}>
                            ${source.toString(16).toUpperCase()}
                        </option>
                    ))}
                </Select>
            )}
        </div>
    );
}

function InstructionRow({
    row,
    event,
    disassembly,
    onJump,
    targetRef,
}: {
    row: DisassemblyRow;
    event: ResourceLoadEvent;
    disassembly: Disassembly;
    onJump: (target: number) => void;
    targetRef?: RefCallback<HTMLDivElement>;
}) {
    const selectBytes = useResourceByteSelection();
    const {offset, length, mnemonic, trap} = row;
    const bytes = event.data.subarray(offset, offset + length);

    return (
        <div
            className="ResourceCodePreview-Row"
            ref={targetRef}
            tabIndex={-1}
            onClick={() => selectBytes(offset, length)}
            style={{height: ROW_HEIGHT}}>
            <ByteOffset offset={offset} />
            {trap ? (
                <span className="ResourceCodePreview-TrapLine">
                    <strong className="ResourceCodePreview-Trap">
                        _{trap.name}
                    </strong>
                    <span className="ResourceCodePreview-Comment">
                        ; {trapComment(trap)}
                    </span>
                </span>
            ) : (
                <>
                    <span className="ResourceCodePreview-Mnemonic">
                        {mnemonic.toLowerCase()}
                    </span>
                    <Operands
                        row={row}
                        origin={event}
                        bytes={bytes}
                        disassembly={disassembly}
                        onJump={onJump}
                    />
                </>
            )}
            <span className="ResourceCodePreview-Bytes">
                {bytesToHexText(bytes)}
            </span>
        </div>
    );
}

function Operands({
    row,
    origin,
    bytes,
    disassembly,
    onJump,
}: {
    row: DisassemblyRow;
    origin: ResourceLoadEvent;
    bytes: Uint8Array;
    disassembly: Disassembly;
    onJump: (target: number) => void;
}) {
    const {operands, target} = row;
    if (origin.type === "CODE") {
        const displacement = jumpTableDisplacement(bytes, row.opcode);
        if (displacement !== undefined) {
            return (
                <span>
                    {operands}
                    <JumpTableReference
                        displacement={displacement}
                        origin={origin}
                    />
                </span>
            );
        }
    }

    if (target === undefined || !disassembly.isBranchTarget(target)) {
        return <span>{operands}</span>;
    }

    // DBcc has a counter register before the destination.
    const prefix = operands.slice(0, operands.indexOf(",") + 1);
    return (
        <span>
            {prefix}
            <Clickable
                className="ResourceCodePreview-Target"
                onClick={event => {
                    event.stopPropagation();
                    onJump(target);
                }}>
                {branchLabel(disassembly, target)}
            </Clickable>
        </span>
    );
}

// Subscribe only for visible calls. CODE 0 and the target segment can each
// arrive after the caller, without invalidating its disassembly.
function JumpTableReference({
    displacement,
    origin,
}: {
    displacement: number;
    origin: ResourceLoadEvent;
}) {
    const codeZero = useRelatedResource(origin, "CODE", 0);
    if (!codeZero) return null;

    const targetResourceId = resolveCodeResourceId(codeZero.data, displacement);
    if (
        targetResourceId === undefined ||
        targetResourceId === origin.resourceId
    ) {
        return null;
    }

    return (
        <span className="ResourceCodePreview-Comment">
            {" ; "}
            <ResourceLink
                origin={origin}
                reference={{type: "CODE", resourceId: targetResourceId}}>
                CODE {targetResourceId}
            </ResourceLink>
        </span>
    );
}

/** Insert one label line per address, even when several routines share it. */
function createPreviewLines(disassembly: Disassembly): PreviewLines {
    const labelRows = getLabelRows(disassembly);
    // Each earlier label shifts the next one down by one line.
    const labelLines = labelRows.map((row, index) => row + index);

    return {
        length: disassembly.length + labelLines.length,
        lineAt(index: number): PreviewLine {
            const labelsBefore = lowerBound(labelLines, index);
            const row = disassembly.rowAt(index - labelsBefore);
            if (labelLines[labelsBefore] === index) {
                return {labelOffset: row.offset};
            }
            return row;
        },
        lineIndexAt(offset: number) {
            const row = disassembly.rowIndexAt(offset);
            if (row < 0) return -1;

            // Count only preceding targets so a jump includes the label itself.
            return row + lowerBound(labelRows, row);
        },
    };
}

function getLabelRows(disassembly: Disassembly): Readonly<Uint32Array> {
    const {branchTargetRows, entryPoints} = disassembly;
    if (!entryPoints.size) {
        return branchTargetRows;
    }

    const rows = new Set(branchTargetRows);
    for (const offset of entryPoints.keys()) {
        rows.add(disassembly.rowIndexAt(offset));
    }
    return Uint32Array.from(rows).sort();
}

type PreviewLines = {
    length: number;
    lineAt(index: number): PreviewLine;
    lineIndexAt(offset: number): number;
};
type PreviewLine = DisassemblyRow | {labelOffset: number};

function useDisassembly(
    event: ResourceLoadEvent,
    getDisassembly: GetDisassembly
): Disassembly | string | undefined {
    const [result, setResult] = useState<Disassembly | string>();
    // If the drawer has preloaded Snow, show rows before the first paint.
    useLayoutEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        async function load() {
            const result = getDisassembly(signal);
            const disassembly =
                result instanceof Promise ? await result : result;
            if (!signal.aborted) setResult(disassembly);
        }
        void load().catch(error => {
            if (!signal.aborted) {
                console.error(
                    "Could not disassemble resource",
                    event.type,
                    event.resourceId,
                    error
                );
                setResult("Could not disassemble this resource.");
            }
        });
        return () => controller.abort();
    }, [event, getDisassembly]);
    return result;
}

const ROW_HEIGHT = 18;

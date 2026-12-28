import {useLayoutEffect, useMemo, useState} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
import {ByteOffset} from "@/controls/ByteOffset";
import {FixedHeightRows, useFixedHeightRows} from "@/controls/FixedHeightRows";
import {bytesToHexText} from "@/lib/strings";
import {assemblyListing, trapComment} from "@/disasm/assembly";
import {
    disassemble68k,
    type Disassembly,
    type DisassemblyRow,
} from "@/disasm/disasm";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {codeSegment} from "@/emulator/common/toolbox/resources/code";
import {type ResourceReactPreview} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceCodePreview.css";

export function createCodePreview(
    event: ResourceLoadEvent
): ResourceReactPreview {
    let disassembly: Disassembly | undefined;
    function getDisassembly(signal?: AbortSignal) {
        if (disassembly) return disassembly;
        const segment =
            event.type === "CODE"
                ? codeSegment(event.data)
                : {data: event.data, offset: 0};
        const result = disassemble68k(segment.data, segment.offset, signal);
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
    return <DisassemblyView disassembly={result} data={event.data} />;
}

function DisassemblyView({
    disassembly,
    data,
}: {
    disassembly: Disassembly;
    data: Uint8Array;
}) {
    const appearance = useAppearance();
    const {scrollerRef, rows, layout} = useFixedHeightRows({
        items: disassembly,
        rowHeight: ROW_HEIGHT,
    });
    const instructions = useMemo(() => {
        try {
            return rows.map(index => disassembly.rowAt(index));
        } catch (error) {
            console.error("Could not disassemble rows", rows, error);
            return null;
        }
    }, [disassembly, rows]);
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
            {instructions ? (
                <FixedHeightRows
                    className="ResourceCodePreview-Rows"
                    layout={layout}>
                    {instructions.map(row => (
                        <InstructionRow
                            key={row.offset}
                            row={row}
                            data={data}
                        />
                    ))}
                </FixedHeightRows>
            ) : (
                <div>Could not disassemble this resource.</div>
            )}
        </div>
    );
}

function InstructionRow({row, data}: {row: DisassemblyRow; data: Uint8Array}) {
    const selectBytes = useResourceByteSelection();
    const {offset, length} = row;
    const bytes = data.subarray(offset, offset + length);
    return (
        <button
            type="button"
            className="ResourceCodePreview-Row"
            onClick={() => selectBytes(offset, length)}
            style={{height: ROW_HEIGHT}}>
            <ByteOffset offset={offset} />
            <Instruction row={row} />
            <span className="ResourceCodePreview-Bytes">
                {bytesToHexText(bytes)}
            </span>
        </button>
    );
}

function Instruction({row}: {row: DisassemblyRow}) {
    const {mnemonic, operands, trap} = row;
    if (trap) {
        return (
            <span className="ResourceCodePreview-TrapLine">
                <strong className="ResourceCodePreview-Trap">
                    _{trap.name}
                </strong>
                <span className="ResourceCodePreview-Comment">
                    ; {trapComment(trap)}
                </span>
            </span>
        );
    }
    return (
        <>
            <span className="ResourceCodePreview-Mnemonic">
                {mnemonic.toLowerCase()}
            </span>
            <span>{operands}</span>
        </>
    );
}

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

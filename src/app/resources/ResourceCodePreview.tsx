import {useLayoutEffect, useState} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
import {ByteOffset} from "@/controls/ByteOffset";
import {FixedHeightRows, useFixedHeightRows} from "@/controls/FixedHeightRows";
import {bytesToHexText} from "@/lib/strings";
import {disassemble68k, type DisassemblyRow} from "@/disasm/disasm";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {codeSegment} from "@/emulator/common/toolbox/resources/code";
import {type ResourceReactPreview} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceCodePreview.css";

export function createCodePreview(
    event: ResourceLoadEvent
): ResourceReactPreview {
    // The event list also creates previews for thumbnails. Only disassemble
    // when the detail view actually mounts.
    return {element: <ResourceCodePreview key={event.id} event={event} />};
}

function ResourceCodePreview({event}: {event: ResourceLoadEvent}) {
    const result = useDisassembly(event);
    if (!result) return <div>Disassembling…</div>;
    if (typeof result === "string") return <div>{result}</div>;
    if (!result.length) return <div>No machine code</div>;
    return <Disassembly rows={result} data={event.data} />;
}

function Disassembly({rows, data}: {rows: DisassemblyRow[]; data: Uint8Array}) {
    const appearance = useAppearance();
    const {
        scrollerRef,
        rows: visibleRows,
        layout,
    } = useFixedHeightRows({
        items: rows,
        rowHeight: ROW_HEIGHT,
    });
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
            <FixedHeightRows
                className="ResourceCodePreview-Rows"
                layout={layout}>
                {visibleRows.map(index => (
                    <InstructionRow key={index} row={rows[index]} data={data} />
                ))}
            </FixedHeightRows>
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
                    {trap.kind === "toolbox" ? "; TB trap" : "; OS trap"}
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

function useDisassembly(event: ResourceLoadEvent) {
    const [result, setResult] = useState<DisassemblyRow[] | string>();
    // If the drawer has preloaded Snow, show rows before the first paint.
    useLayoutEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        async function load() {
            const segment =
                event.type === "CODE"
                    ? codeSegment(event.data)
                    : {data: event.data, offset: 0};
            const result = disassemble68k(segment.data, segment.offset, signal);
            const rows = result instanceof Promise ? await result : result;
            if (!signal.aborted) setResult(rows);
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
    }, [event]);
    return result;
}

const ROW_HEIGHT = 18;

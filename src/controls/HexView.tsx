import {
    forwardRef,
    useCallback,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ClipboardEvent,
    type CSSProperties,
    type ForwardedRef,
    type KeyboardEvent,
    type PointerEvent,
    type RefObject,
} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {ByteOffset} from "@/controls/ByteOffset";
import {FixedHeightRows, useFixedHeightRows} from "@/controls/FixedHeightRows";
import {Placard} from "@/controls/Placard";
import {bytesToHexText, HEX_BYTES, pluralize} from "@/lib/strings";
import "@/controls/Input.css";
import "@/controls/HexView.css";

export type HexViewHandle = {
    /** Select and reveal a nonempty byte range wholly within the current data. */
    selectBytes(offset: number, length: number): void;
};

export const HexView = forwardRef(function HexView(
    {data}: {data: Uint8Array},
    ref: ForwardedRef<HexViewHandle>
) {
    const appearance = useAppearance();
    const {scrollerRef, bytesPerRow, rows, layout, scale} =
        useHexViewLayout(data);
    const {selection, handlers, selectBytes} = useHexViewSelection({
        data,
        scrollerRef,
        bytesPerRow,
        scale,
    });
    useImperativeHandle(ref, () => ({selectBytes}));
    useHexViewHighlights({
        scrollerRef,
        selection,
        rows,
        bytesPerRow,
        dataLength: data.length,
    });

    return (
        <div
            className={classNames(
                "HexView",
                `HexView-${appearance}`,
                "Input",
                "Input-Flush",
                `Input-${appearance}`
            )}
            style={
                {
                    "--hex-columns": `${hexPosition(bytesPerRow - 1) + 2}ch`,
                    "--ascii-columns": `${bytesPerRow}ch`,
                    "--hex-row-height": `${ROW_HEIGHT}px`,
                } as CSSProperties
            }>
            <div
                className="HexView-Scroller"
                ref={scrollerRef}
                tabIndex={0}
                {...handlers}>
                {data.length ? (
                    <FixedHeightRows className="HexView-Rows" layout={layout}>
                        {rows.map(index => (
                            <HexViewRow
                                key={index}
                                data={data}
                                index={index}
                                bytesPerRow={bytesPerRow}
                            />
                        ))}
                    </FixedHeightRows>
                ) : (
                    <p className="HexView-Empty">No data</p>
                )}
            </div>
            <HexSelectionStatus data={data} selection={selection} />
        </div>
    );
});

function HexViewRow({
    data,
    index,
    bytesPerRow,
}: {
    data: Uint8Array;
    index: number;
    bytesPerRow: number;
}) {
    const offset = index * bytesPerRow;
    const bytes = data.subarray(offset, offset + bytesPerRow);
    return (
        <div
            className={classNames("HexView-Row", {
                "HexView-Row-Alternate": index % 2 === 1,
            })}>
            <ByteOffset offset={offset} />
            <span
                className="HexView-Hex"
                data-column="hex"
                data-offset={offset}>
                {bytesToHexText(bytes)}
            </span>
            <span
                className="HexView-Ascii"
                data-column="ascii"
                data-offset={offset}>
                {asciiText(bytes)}
            </span>
        </div>
    );
}

function HexSelectionStatus({
    data,
    selection,
}: {
    data: Uint8Array;
    selection: ByteSelection | undefined;
}) {
    const range = selection && selectedRange(selection);
    const length = range ? range.end - range.start : 0;

    let selectionStatus;
    if (range) {
        selectionStatus = [
            `Selected $${range.start.toString(16).toUpperCase()}–$${(range.end - 1).toString(16).toUpperCase()}`,
            `${length.toLocaleString()} ${pluralize(length, "byte")}`,
        ].join(" · ");
    } else {
        selectionStatus = `${data.length.toLocaleString()} ${pluralize(data.length, "byte")}`;
    }

    let decodedStatus;
    if (range && (length === 1 || length === 2 || length === 4)) {
        const view = new DataView(
            data.buffer,
            data.byteOffset + range.start,
            length
        );
        // oxlint-disable typescript/unbound-method
        const [unsignedFn, signedFn] = {
            1: [view.getUint8, view.getInt8],
            2: [view.getUint16, view.getInt16],
            4: [view.getUint32, view.getInt32],
        }[length];
        // oxlint-enable typescript/unbound-method
        const unsigned = unsignedFn.call(view, 0);
        const signed = signedFn.call(view, 0);
        decodedStatus = `Unsigned: ${unsigned.toLocaleString()} · Signed: ${signed.toLocaleString()}`;
    }
    return (
        <Placard className="HexView-Status">
            <span className="HexView-Selection">{selectionStatus}</span>
            {decodedStatus && (
                <span
                    className="HexView-Decoded"
                    title={length > 1 ? "Big-endian" : undefined}>
                    {decodedStatus}
                </span>
            )}
        </Placard>
    );
}

/** Reflow the hex grid without losing the first visible byte. */
function useHexViewLayout(data: Uint8Array) {
    const [bytesPerRow, setBytesPerRow] = useState(8);
    const onWidthChange = useCallback((width: number) => {
        setBytesPerRow(width >= FULL_ROW_MIN_WIDTH ? 16 : 8);
    }, []);
    // Pair the column count with the hook's last scroll offset. Resizing
    // back to the original width restores even a partially visible row.
    const anchoredBytesPerRow = useRef(bytesPerRow);
    const scrollAnchor = useMemo(
        () => ({
            save() {
                anchoredBytesPerRow.current = bytesPerRow;
            },
            restoreRow(firstRow: number) {
                const previous = anchoredBytesPerRow.current;
                if (previous === bytesPerRow) return undefined;
                const firstByte = firstRow * previous;
                return Math.floor(firstByte / bytesPerRow);
            },
        }),
        [bytesPerRow]
    );
    const view = useFixedHeightRows({
        items: data,
        rowCount: Math.ceil(data.length / bytesPerRow),
        rowHeight: ROW_HEIGHT,
        onWidthChange,
        scrollAnchor,
    });
    return {...view, bytesPerRow};
}

function useHexViewSelection({
    data,
    scrollerRef,
    bytesPerRow,
    scale,
}: {
    data: Uint8Array;
    scrollerRef: RefObject<HTMLDivElement>;
    bytesPerRow: number;
    scale: number;
}) {
    const [selection, setSelection] = useState<ByteSelection>();
    const [selectionData, setSelectionData] = useState(data);
    if (selectionData !== data) {
        setSelectionData(data);
        setSelection(undefined);
    }
    // Clearing the highlight keeps the clicked byte as the keyboard origin.
    const cursor = useRef<{offset: number; column: HexColumn}>({
        offset: 0,
        column: "hex",
    });
    const drag = useRef<{
        pointerId: number;
        column: HexColumn;
        anchor: number;
        x: number;
        y: number;
        startX: number;
        startY: number;
        selecting: boolean;
        updateFrameId?: number;
    }>();

    function offsetAtPoint(x: number, y: number, column: HexColumn): number {
        const scroller = scrollerRef.current!;
        const bounds = scroller.getBoundingClientRect();
        const row = Math.floor(
            (clamp(y - bounds.top, 0, scroller.clientHeight - 1) +
                scroller.scrollTop * scale) /
                ROW_HEIGHT
        );
        const cell = scroller.querySelector<HTMLElement>(
            `[data-column="${column}"]`
        )!;
        const rect = cell.getBoundingClientRect();
        const characters =
            column === "hex" ? hexPosition(bytesPerRow - 1) + 2 : bytesPerRow;
        const character = Math.floor(
            (x - rect.left) / (rect.width / characters)
        );
        const byte =
            column === "hex"
                ? Math.floor(character / HEX_GROUP_CHARS) * 2 +
                  Math.min(1, Math.floor((character % HEX_GROUP_CHARS) / 2))
                : character;
        return clamp(
            row * bytesPerRow + clamp(byte, 0, bytesPerRow - 1),
            0,
            data.length - 1
        );
    }

    function updateDrag() {
        const current = drag.current;
        if (!current) {
            return;
        }

        current.updateFrameId = undefined;
        const scroller = scrollerRef.current!;
        const bounds = scroller.getBoundingClientRect();
        const top = bounds.top;
        const outside =
            current.y < top
                ? current.y - top
                : Math.max(0, current.y - top - scroller.clientHeight);
        const beforeScroll = scroller.scrollTop;
        scroller.scrollTop +=
            clamp(outside, -MAX_DRAG_SCROLL_STEP, MAX_DRAG_SCROLL_STEP) / scale;
        const focus = offsetAtPoint(current.x, current.y, current.column);
        setSelection(previous =>
            previous?.focus === focus &&
            previous.anchor === current.anchor &&
            previous.column === current.column
                ? previous
                : {anchor: current.anchor, focus, column: current.column}
        );
        if (scroller.scrollTop !== beforeScroll) {
            current.updateFrameId = requestAnimationFrame(updateDrag);
        }
    }

    function stopDrag() {
        if (drag.current?.updateFrameId !== undefined) {
            cancelAnimationFrame(drag.current.updateFrameId);
        }
        drag.current = undefined;
    }

    function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || !event.isPrimary || !data.length) return;
        const cell = (event.target as HTMLElement).closest<HTMLElement>(
            "[data-column]"
        );
        if (!cell) {
            return;
        }

        event.preventDefault();
        const column = cell.dataset.column as HexColumn;
        const offset = offsetAtPoint(event.clientX, event.clientY, column);
        cursor.current = {offset, column};
        stopDrag();
        drag.current = {
            pointerId: event.pointerId,
            column,
            anchor: event.shiftKey && selection ? selection.anchor : offset,
            x: event.clientX,
            y: event.clientY,
            startX: event.clientX,
            startY: event.clientY,
            selecting: event.shiftKey,
        };
        event.currentTarget.focus({preventScroll: true});
        event.currentTarget.setPointerCapture(event.pointerId);
        updateDrag();
    }

    function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
        if (!drag.current || drag.current.pointerId !== event.pointerId) {
            return;
        }
        drag.current.x = event.clientX;
        drag.current.y = event.clientY;
        if (
            Math.hypot(
                event.clientX - drag.current.startX,
                event.clientY - drag.current.startY
            ) >= DRAG_THRESHOLD
        ) {
            drag.current.selecting = true;
        }
        if (drag.current.updateFrameId === undefined) {
            updateDrag();
        }
    }

    function handlePointerUp() {
        if (drag.current && !drag.current.selecting) {
            setSelection(undefined);
        }
        stopDrag();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (!data.length) {
            return;
        }
        const command = event.metaKey || event.ctrlKey;
        const column = selection?.column ?? cursor.current.column;
        if (command && event.key.toLowerCase() === "a") {
            event.preventDefault();
            setSelection({
                anchor: 0,
                focus: data.length - 1,
                column,
            });
            return;
        }
        let focus = selection?.focus ?? cursor.current.offset;
        const page =
            Math.max(
                1,
                Math.floor(scrollerRef.current!.clientHeight / ROW_HEIGHT) - 1
            ) * bytesPerRow;
        switch (event.key) {
            case "ArrowLeft":
                focus--;
                break;
            case "ArrowRight":
                focus++;
                break;
            case "ArrowUp":
                focus -= bytesPerRow;
                break;
            case "ArrowDown":
                focus += bytesPerRow;
                break;
            case "PageUp":
                focus -= page;
                break;
            case "PageDown":
                focus += page;
                break;
            case "Home":
                focus = command
                    ? 0
                    : Math.floor(focus / bytesPerRow) * bytesPerRow;
                break;
            case "End":
                focus = command
                    ? data.length - 1
                    : Math.floor(focus / bytesPerRow) * bytesPerRow +
                      bytesPerRow -
                      1;
                break;
            default:
                return;
        }
        event.preventDefault();
        if (
            !event.shiftKey &&
            selection &&
            selection.anchor !== selection.focus &&
            (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
            const {start, end} = selectedRange(selection);
            focus = event.key === "ArrowLeft" ? start : end - 1;
        }
        focus = clamp(focus, 0, data.length - 1);
        setSelection({
            anchor: event.shiftKey
                ? (selection?.anchor ?? cursor.current.offset)
                : focus,
            focus,
            column,
        });
        revealBytes(focus, focus, "nearest");
    }

    function selectBytes(offset: number, length: number) {
        stopDrag();
        const focus = offset + length - 1;
        setSelection({anchor: offset, focus, column: "hex"});
        const scroller = scrollerRef.current!;
        scroller.focus({preventScroll: true});
        // Reveal the entire control, including the selection status.
        scroller.parentElement!.scrollIntoView({block: "nearest"});
        revealBytes(offset, focus, "start");
    }

    function revealBytes(
        first: number,
        last: number,
        align: "start" | "nearest"
    ) {
        const scroller = scrollerRef.current!;
        const top = scroller.scrollTop * scale;
        const start = Math.floor(first / bytesPerRow) * ROW_HEIGHT;
        const end = (Math.floor(last / bytesPerRow) + 1) * ROW_HEIGHT;
        if (start >= top && end <= top + scroller.clientHeight) return;

        // Field jumps start at the first selected row. Arrow keys scroll
        // just enough to reveal the moving end of the selection.
        scroller.scrollTop =
            align === "start" || start < top
                ? Math.floor(start / scale)
                : Math.ceil((end - scroller.clientHeight) / scale);
    }

    function handleCopy(event: ClipboardEvent<HTMLDivElement>) {
        if (!selection) return;
        const {start, end} = selectedRange(selection);
        event.clipboardData.setData(
            "text/plain",
            selectionText(data.subarray(start, end), selection.column)
        );
        event.preventDefault();
    }

    useLayoutEffect(() => {
        cursor.current = {offset: 0, column: "hex"};
        return stopDrag;
    }, [data]);

    return {
        selection,
        selectBytes,
        handlers: {
            onPointerDown: handlePointerDown,
            onPointerMove: handlePointerMove,
            onPointerUp: handlePointerUp,
            onPointerCancel: stopDrag,
            onLostPointerCapture: stopDrag,
            onKeyDown: handleKeyDown,
            onCopy: handleCopy,
        },
    };
}

function useHexViewHighlights({
    scrollerRef,
    selection,
    rows,
    bytesPerRow,
    dataLength,
}: {
    scrollerRef: RefObject<HTMLDivElement>;
    selection: ByteSelection | undefined;
    rows: number[];
    bytesPerRow: number;
    dataLength: number;
}) {
    const PRIMARY_HIGHLIGHT = "hex-view-primary";
    const LINKED_HIGHLIGHT = "hex-view-linked";

    // Selection lives in byte offsets. Highlights point to DOM text nodes,
    // so rebuild them when scrolling replaces the rendered rows.
    useLayoutEffect(() => {
        if (
            !selection ||
            typeof Highlight !== "function" ||
            typeof CSS.highlights !== "object"
        ) {
            return;
        }

        const {start, end} = selectedRange(selection);
        const owned: {highlight: Highlight; range: StaticRange}[] = [];
        for (const element of scrollerRef.current!.querySelectorAll<HTMLElement>(
            "[data-column]"
        )) {
            const offset = Number(element.dataset.offset);
            const from = Math.max(start - offset, 0);
            const to = Math.min(end - offset, bytesPerRow, dataLength - offset);
            if (from >= to) {
                continue;
            }

            const column = element.dataset.column as HexColumn;
            const name =
                column === selection.column
                    ? PRIMARY_HIGHLIGHT
                    : LINKED_HIGHLIGHT;
            const highlight = CSS.highlights.get(name) ?? new Highlight();
            const range = new StaticRange({
                startContainer: element.firstChild!,
                startOffset: column === "hex" ? hexPosition(from) : from,
                endContainer: element.firstChild!,
                endOffset: column === "hex" ? hexPosition(to - 1) + 2 : to,
            });
            highlight.add(range);
            CSS.highlights.set(name, highlight);
            owned.push({highlight, range});
        }
        return () => {
            for (const {highlight, range} of owned) highlight.delete(range);
            for (const name of [PRIMARY_HIGHLIGHT, LINKED_HIGHLIGHT]) {
                if (CSS.highlights.get(name)?.size === 0)
                    CSS.highlights.delete(name);
            }
        };
    }, [selection, rows, bytesPerRow, dataLength, scrollerRef]);
}

type HexColumn = "hex" | "ascii";
type ByteSelection = {anchor: number; focus: number; column: HexColumn};

function selectedRange({anchor, focus}: ByteSelection): {
    start: number;
    end: number;
} {
    return {start: Math.min(anchor, focus), end: Math.max(anchor, focus) + 1};
}

function hexPosition(byte: number): number {
    return byte * 2 + Math.floor(byte / 2);
}

function asciiText(bytes: Uint8Array): string {
    return Array.from(bytes, byte =>
        byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : "."
    ).join("");
}

function selectionText(bytes: Uint8Array, column: HexColumn): string {
    // Bound the temporary per-byte arrays when copying a large resource.
    const COPY_CHUNK_BYTES = 16 * 1024;
    const chunks: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += COPY_CHUNK_BYTES) {
        const chunk = bytes.subarray(offset, offset + COPY_CHUNK_BYTES);
        chunks.push(
            column === "hex"
                ? Array.from(chunk, byte => HEX_BYTES[byte]).join(" ")
                : asciiText(chunk)
        );
    }
    return chunks.join(column === "hex" ? " " : "");
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
}

const ROW_HEIGHT = 20;
const FULL_ROW_MIN_WIDTH = 496;

const HEX_GROUP_CHARS = 5;

const MAX_DRAG_SCROLL_STEP = 24;
const DRAG_THRESHOLD = 2;

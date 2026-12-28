import {
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
    type RefObject,
} from "react";
import {flushSync} from "react-dom";
import classNames from "classnames";
import "@/controls/FixedHeightRows.css";

/**
 * @fileoverview A fixed-height alternative to React Virtual for large lists.
 * A uniform row height lets us compute positions without allocating a
 * measurement for every row. Sticky positioning keeps the previous rows
 * visible when fast scrolling outruns React. Also handles scaling for scrollable
 * areas beyond browser rendering engine limits.
 *
 * Call `useFixedHeightRows({items, rowHeight})` and attach `scrollerRef` to
 * the scroll container. Inside it, pass `layout` to `FixedHeightRows` and
 * use `rows.map(index => …)` to render its children.
 */

/**
 * Attach scrollerRef to the scrolling element and render the returned row
 * indices inside FixedHeightRows. Each row must occupy exactly rowHeight pixels.
 * Replacing items resets the scroll position. Override rowCount when a row
 * spans multiple items.
 */
export function useFixedHeightRows({
    items,
    rowCount = items.length,
    rowHeight,
    onWidthChange,
    scrollAnchor,
}: {
    items: {length: number};
    rowCount?: number;
    rowHeight: number;
    onWidthChange?: (width: number) => void;
    scrollAnchor?: {
        /** Remember the layout at the last scroll, before any resizes. */
        save(): void;
        /** Remap the first visible row, or return undefined to keep the exact offset. */
        restoreRow(firstRow: number): number | undefined;
    };
}): {
    scrollerRef: RefObject<HTMLDivElement>;
    /** Row indices in display order, including overscan. */
    rows: number[];
    /** Logical pixels per pixel of scrollTop. Row heights stay unscaled. */
    scale: number;
    layout: RowLayout;
} {
    const scrollerRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState(0);
    const [rendered, setWindow] = useState<RowWindow>({rows: [], top: 0});
    const lastWindow = useRef(rendered);
    const scrollOffset = useRef(0);
    const totalHeight = rowCount * rowHeight;
    const scrollHeight = Math.min(totalHeight, MAX_SCROLL_HEIGHT);
    // Scale the scrollable distance, excluding the viewport at both sizes,
    // so dragging to the end still reveals the last row.
    const scale =
        totalHeight > MAX_SCROLL_HEIGHT
            ? (totalHeight - height) / (scrollHeight - height)
            : 1;

    // Track the size of the scrolling element.
    useLayoutEffect(() => {
        const element = scrollerRef.current!;
        function resize() {
            setHeight(element.clientHeight);
            onWidthChange?.(element.clientWidth);
        }
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        resize();
        return () => observer.disconnect();
    }, [onWidthChange]);

    // Reset scroll position when the items change (presumably we're displaying
    // a different set).
    useLayoutEffect(() => {
        scrollOffset.current = 0;
    }, [items]);

    // Update the rendered window after layout and scroll offset changes. Also
    // handles saving and restoring of scroll position and anchoring.
    useLayoutEffect(() => {
        const element = scrollerRef.current!;
        // The new scroll height is now in the DOM. Round down when aligning
        // a row so the browser can't scroll its first pixels out of view.
        const offset = scrollOffset.current;
        const row = scrollAnchor?.restoreRow(Math.floor(offset / rowHeight));
        element.scrollTop =
            row === undefined
                ? offset / scale
                : Math.floor((row * rowHeight) / scale);

        // Only real scrolls replace the anchor. Saving the rounded position
        // after each resize would gradually move it.
        let lastScrollTop = element.scrollTop;
        function update(event?: Event) {
            // Resizing can clamp scrollTop before ResizeObserver runs.
            if (element.clientHeight !== height) {
                return;
            }

            const physical = element.scrollTop;
            const logical = physical * scale;
            if (physical !== lastScrollTop) {
                scrollOffset.current = logical;
                scrollAnchor?.save();
                lastScrollTop = physical;
            }

            const start = Math.max(
                0,
                Math.floor(logical / rowHeight) - OVERSCAN
            );
            const end = Math.min(
                rowCount,
                Math.ceil((logical + height) / rowHeight) + OVERSCAN
            );
            // Compress the scrollbar while keeping the rendered block the
            // same distance from the top of the viewport.
            const top = physical + (start * rowHeight - logical);
            const next = getRowWindow(lastWindow.current, start, end, top);
            // Skip flushSync when native scrolling alone can move the rows.
            if (next === lastWindow.current) {
                return;
            }
            lastWindow.current = next;

            // Commit scroll updates before paint. Layout effects already do so.
            if (event) {
                flushSync(() => setWindow(next));
            } else {
                setWindow(next);
            }
        }
        update();
        element.addEventListener("scroll", update);
        return () => element.removeEventListener("scroll", update);
    }, [items, rowCount, height, rowHeight, scale, scrollAnchor]);

    const {rows, top} = rendered;
    const layout = {
        scrollHeight,
        viewportHeight: height,
        top,
        renderedHeight: rows.length * rowHeight,
    };
    return {scrollerRef, rows, scale, layout};
}

type RowLayout = {
    scrollHeight: number;
    viewportHeight: number;
    /** Position of the first rendered row in the scrollable element. */
    top: number;
    renderedHeight: number;
};

function getRowWindow(
    previous: RowWindow,
    start: number,
    end: number,
    top: number
): RowWindow {
    const {rows} = previous;
    if ((rows[0] ?? 0) === start && rows.length === end - start) {
        if (previous.top === top) {
            // Preserve object identity so the caller can skip the update.
            return previous;
        }
        // A scaled scrollbar can shift the same rows. Reuse their indices.
        return {rows, top};
    }
    return {rows: Array.from({length: end - start}, (_, i) => start + i), top};
}

type RowWindow = {rows: number[]; top: number};

/**
 * Implementation of Pierre's “Inverse Sticky Technique”. It lets rows scroll
 * normally through the overscan, then pins the rendered block to the viewport
 * edge if scrolling outruns React rendering. For more details, see
 * https://pierre.computer/writing/on-rendering-diffs.
 */
export function FixedHeightRows({
    className,
    layout,
    children,
}: {
    className?: string;
    layout: RowLayout;
    children: ReactNode;
}) {
    const {scrollHeight, top, viewportHeight, renderedHeight} = layout;
    // Let the window move by its excess height in either direction. Once
    // its trailing edge reaches the viewport, sticky positioning holds it there.
    const inset = Math.min(0, viewportHeight - renderedHeight);
    return (
        <div
            className={classNames("FixedHeightRows", className)}
            style={{height: scrollHeight}}>
            {/* Scaled scrolling can put the first overscan row above zero. */}
            <div
                style={{
                    height: Math.max(0, top),
                    marginBottom: Math.min(0, top),
                }}
            />
            <div
                className="FixedHeightRows-Window"
                style={{top: inset, bottom: inset}}>
                {children}
            </div>
        </div>
    );
}

// WebKit caps element heights at roughly 16 million pixels. A 64 MiB
// resource can exceed that in both the hex and disassembly views.
const MAX_SCROLL_HEIGHT = 8_000_000;
const OVERSCAN = 4;

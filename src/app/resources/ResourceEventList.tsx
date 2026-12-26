import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useSyncExternalStore,
} from "react";
import classNames from "classnames";
import {defaultRangeExtractor, type Range} from "@tanstack/react-virtual";
import {DrawerHeader} from "@/controls/Drawer";
import {Input} from "@/controls/Input";
import {Placard} from "@/controls/Placard";
import {
    ResourceThumbnail,
    ResourcePreviewMetadata,
} from "@/app/resources/ResourcePreview";
import {
    resourceEventRows,
    type ResourceEventRow,
} from "@/app/resources/resource-event-rows";
import {
    type ResourceEventsStore,
    createResourceEventSearchPredicate,
    formatResourceEventSource,
    formatResourceEventProgram,
} from "@/emulator/ui/resource-events";
import {type ResourcePreviews} from "@/emulator/ui/resource-preview";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {useVirtualizedList} from "@/lib/useVirtualizedList";
import {useSearchFilter} from "@/lib/search";
import {formatByteSize, pluralize} from "@/lib/strings";
import {initializePict} from "@/pict/pict";
import "@/app/resources/ResourceEventList.css";

export function ResourceEventList({
    store,
    search,
    onSearchChange,
    onSelect,
    hidden,
}: {
    store: ResourceEventsStore;
    search: string;
    onSearchChange: (value: string) => void;
    onSelect: (event: ResourceLoadEvent) => void;
    hidden: boolean;
}) {
    useEffect(() => {
        void initializePict().catch(error => {
            console.warn("Could not initialize PICT decoder", error);
        });
    }, []);
    const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const resourceEvents = useSearchFilter(
        snapshot.events,
        search,
        createResourceEventSearchPredicate
    );
    const rows = useMemo(
        () => resourceEventRows(resourceEvents),
        [resourceEvents]
    );
    const {virtualizer, scrollRef, items} = useResourceEventsVirtualizer(rows);
    useLayoutEffect(() => {
        virtualizer.scrollToEnd();
    }, [store, search, virtualizer]);
    return (
        <div
            className={classNames("ResourceEventList", {
                "ResourceEventList-Hidden": hidden,
            })}>
            <ResourceEventsHeader
                snapshot={snapshot}
                search={search}
                onSearchChange={onSearchChange}
                filteredCount={resourceEvents.length}
            />
            <div
                className="ResourceEventList-Scroller"
                ref={scrollRef}
                role="region"
                aria-label="Resource loads"
                tabIndex={0}>
                {resourceEvents.length === 0 ? (
                    <p>
                        {snapshot.events.length
                            ? "No resource loads match your search."
                            : "Waiting for resource loads…"}
                    </p>
                ) : (
                    <ol
                        className="ResourceEventList-Rows"
                        style={{height: virtualizer.getTotalSize()}}>
                        {items.map(item => {
                            const row = rows[item.index];
                            if (row.type === "group") {
                                return (
                                    <li
                                        className="ResourceEventList-Row ResourceEventList-Group"
                                        key={item.key}
                                        style={{
                                            top: item.start,
                                            height:
                                                RESOURCE_GROUP_HEIGHT +
                                                row.count *
                                                    RESOURCE_EVENT_HEIGHT,
                                        }}>
                                        <div
                                            className="ResourceEventList-GroupHeader"
                                            ref={virtualizer.measureElement}
                                            data-index={item.index}>
                                            <ResourceEventGroup
                                                event={row.event}
                                                count={row.count}
                                            />
                                        </div>
                                    </li>
                                );
                            }
                            return (
                                <li
                                    className="ResourceEventList-Row"
                                    key={item.key}
                                    ref={virtualizer.measureElement}
                                    data-index={item.index}
                                    style={{top: item.start}}>
                                    <ResourceEvent
                                        event={row.event}
                                        previews={store.previews}
                                        onSelect={onSelect}
                                    />
                                </li>
                            );
                        })}
                    </ol>
                )}
            </div>
        </div>
    );
}

function ResourceEventsHeader({
    snapshot,
    search,
    onSearchChange,
    filteredCount,
}: {
    snapshot: ReturnType<ResourceEventsStore["getSnapshot"]>;
    search: string;
    onSearchChange: (value: string) => void;
    filteredCount: number;
}) {
    return (
        <DrawerHeader className="ResourceEventsHeader">
            <Input
                type="search"
                className="ResourceEventsHeader-Search"
                aria-label="Filter resources"
                placeholder="Filter resources…"
                title={
                    'Combine words, "quoted phrases", type:ICON, id:128, name:"About", ' +
                    "file:Finder, app:TeachText, has:preview, is:icon, and is:startup. " +
                    "Prefix an operator with - to exclude matches, e.g. -has:preview."
                }
                spellCheck={false}
                value={search}
                onChange={event => onSearchChange(event.currentTarget.value)}
            />
            <div className="ResourceEventsHeader-Status">
                <div>
                    {search.trim() && `${filteredCount.toLocaleString()} of `}
                    {snapshot.events.length.toLocaleString()} resource{" "}
                    {pluralize(snapshot.events.length, "load")}
                </div>
                {snapshot.discardedCount > 0 && (
                    <p>
                        {snapshot.discardedCount.toLocaleString()} older events
                        discarded.
                    </p>
                )}
                {snapshot.oversizedCount > 0 && (
                    <p>
                        {snapshot.oversizedCount.toLocaleString()} resources
                        exceeded the size capture limit.
                    </p>
                )}
                {snapshot.unavailableCount > 0 && (
                    <p>
                        {snapshot.unavailableCount.toLocaleString()} resource
                        payloads were unavailable.
                    </p>
                )}
            </div>
        </DrawerHeader>
    );
}

function ResourceEvent({
    event,
    previews,
    onSelect,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
    onSelect: (event: ResourceLoadEvent) => void;
}) {
    return (
        <button
            type="button"
            className="ResourceEvent"
            aria-label={`${event.type} ${event.resourceId}${event.name ? ` ${event.name}` : ""}`}
            onClick={() => onSelect(event)}>
            <ResourceThumbnail event={event} previews={previews} />
            <span className="ResourceEvent-Label">
                <strong>
                    {event.type} {event.resourceId}
                </strong>
                {event.name && <span title={event.name}>{event.name}</span>}
            </span>
            <span className="ResourceEvent-Metadata">
                <span>{formatByteSize(event.data.byteLength)}</span>
                <ResourcePreviewMetadata event={event} previews={previews} />
            </span>
        </button>
    );
}

function ResourceEventGroup({
    event,
    count,
}: {
    event: ResourceLoadEvent;
    count: number;
}) {
    const source = formatResourceEventSource(event);
    const program = formatResourceEventProgram(event);
    const name = event.isRom
        ? "ROM"
        : (event.file?.name ??
          event.file?.path?.slice(event.file.path.lastIndexOf(":") + 1) ??
          "Source unavailable");
    return (
        <Placard className="ResourceEventGroup">
            <div className="ResourceEventGroup-Source">
                <h3 title={name}>{name}</h3>
                {source !== name && (
                    <div className="ResourceEventGroup-Path" title={source}>
                        {source}
                    </div>
                )}
            </div>
            <div className="ResourceEventGroup-Summary">
                <strong className="ResourceEventGroup-Program" title={program}>
                    {program}
                </strong>
                <div className="ResourceEventGroup-Count">
                    {count.toLocaleString()} {pluralize(count, "resource")}
                </div>
            </div>
        </Placard>
    );
}

function useResourceEventsVirtualizer(rows: readonly ResourceEventRow[]) {
    const rangeExtractor = useCallback(
        (range: Range) => {
            const activeHeaderIndex = rows[range.startIndex].headerIndex;
            return [
                ...new Set([
                    activeHeaderIndex,
                    ...defaultRangeExtractor(range),
                ]),
            ].sort((a, b) => a - b);
        },
        [rows]
    );
    const {virtualizer, scrollRef} = useVirtualizedList({
        count: rows.length,
        getItemKey: useCallback(
            index => `${rows[index].type}-${rows[index].event.id}`,
            [rows]
        ),
        estimateSize: useCallback(
            index =>
                rows[index].type === "group"
                    ? RESOURCE_GROUP_HEIGHT
                    : RESOURCE_EVENT_HEIGHT,
            [rows]
        ),
        overscan: 5,
        rangeExtractor,
    });
    const items = virtualizer.getVirtualItems();
    return {virtualizer, scrollRef, items};
}

const RESOURCE_GROUP_HEIGHT = 52;
const RESOURCE_EVENT_HEIGHT = 48;

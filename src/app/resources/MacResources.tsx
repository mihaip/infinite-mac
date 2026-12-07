import {Drawer, DrawerContents, DrawerHeader} from "@/controls/Drawer";
import {Input} from "@/controls/Input";
import {Placard} from "@/controls/Placard";
import {ResourceThumbnail} from "@/app/resources/ResourcePreview";
import resourcesIcon from "@/Images/Resources.png";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
    useSyncExternalStore,
} from "react";
import {useVirtualizedList} from "@/lib/useVirtualizedList";
import {useSearchFilter} from "@/lib/search";
import {
    type ResourceEvents,
    createResourceEventSearchPredicate,
    formatResourceEventSource,
} from "@/emulator/ui/resource-events";
import {type ResourcePreviews} from "@/emulator/ui/resource-preview";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import "@/app/resources/MacResources.css";
import {initializePict} from "@/pict/pict";
import {defaultRangeExtractor, type Range} from "@tanstack/react-virtual";
import {
    resourceEventRows,
    type ResourceEventRow,
} from "@/app/resources/resource-event-rows";

export function MacResources({events}: {events: ResourceEvents}) {
    const [search, setSearch] = useState("");
    return (
        <Drawer
            title="Resources"
            titleIconUrl={resourcesIcon}
            contents={() => (
                <DrawerContents className="MacResources-Contents">
                    <ResourceEventList
                        events={events}
                        search={search}
                        onSearchChange={setSearch}
                    />
                </DrawerContents>
            )}
        />
    );
}

function ResourceEventList({
    events,
    search,
    onSearchChange,
}: {
    events: ResourceEvents;
    search: string;
    onSearchChange: (value: string) => void;
}) {
    useEffect(() => {
        void initializePict().catch(error => {
            console.warn("Could not initialize PICT decoder", error);
        });
    }, []);
    const snapshot = useSyncExternalStore(events.subscribe, events.getSnapshot);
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
    }, [events, search, virtualizer]);
    return (
        <div
            className="MacResources-Container"
            onKeyDown={event => event.stopPropagation()}
            onKeyUp={event => event.stopPropagation()}>
            <ResourceEventsHeader
                snapshot={snapshot}
                search={search}
                onSearchChange={onSearchChange}
                filteredCount={resourceEvents.length}
            />
            <div
                className="MacResources"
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
                        className="MacResources-Events"
                        style={{height: virtualizer.getTotalSize()}}>
                        {items.map(item => {
                            const row = rows[item.index];
                            if (row.type === "group") {
                                return (
                                    <li
                                        className="MacResources-Row MacResources-Group"
                                        key={item.key}
                                        style={{
                                            top: item.start,
                                            height:
                                                RESOURCE_GROUP_HEIGHT +
                                                row.count *
                                                    RESOURCE_EVENT_HEIGHT,
                                        }}>
                                        <div
                                            className="MacResources-GroupHeader"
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
                                    className="MacResources-Row"
                                    key={item.key}
                                    ref={virtualizer.measureElement}
                                    data-index={item.index}
                                    style={{top: item.start}}>
                                    <ResourceEvent
                                        event={row.event}
                                        previews={events.previews}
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
    snapshot: ReturnType<ResourceEvents["getSnapshot"]>;
    search: string;
    onSearchChange: (value: string) => void;
    filteredCount: number;
}) {
    return (
        <DrawerHeader>
            <Input
                type="search"
                className="MacResources-Search"
                aria-label="Filter resources"
                placeholder="Filter resources…"
                title={
                    'Combine words, "quoted phrases", type:ICON, id:128, name:"About", file:Finder, app:TeachText, has:preview, is:icon, and is:startup.'
                }
                spellCheck={false}
                value={search}
                onChange={event => onSearchChange(event.currentTarget.value)}
            />
            <div className="MacResources-Status">
                <div>
                    {search.trim() && `${filteredCount.toLocaleString()} of `}
                    {snapshot.events.length.toLocaleString()} resource{" "}
                    {snapshot.events.length === 1 ? "load" : "loads"}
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
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    return (
        <div className="MacResources-Event">
            <ResourceThumbnail event={event} previews={previews} />
            <div className="MacResources-EventLabel">
                <strong>
                    {event.type} {event.resourceId}
                </strong>
                {event.name && <span title={event.name}>{event.name}</span>}
            </div>
            <div className="MacResources-EventMetadata">
                <span>{event.data.byteLength.toLocaleString()} bytes</span>
            </div>
        </div>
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
    const program =
        event.processName ??
        (event.isStartup ? "System startup" : "Unknown program");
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
                    {count.toLocaleString()}{" "}
                    {count === 1 ? "resource" : "resources"}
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

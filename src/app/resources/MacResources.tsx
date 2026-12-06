import {Drawer, DrawerContents, DrawerHeader} from "@/controls/Drawer";
import {Input} from "@/controls/Input";
import {ResourcePreview} from "@/app/resources/ResourcePreview";
import resourcesIcon from "@/Images/Resources.png";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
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
import {
    hasResourcePreview,
    type ResourcePreviews,
} from "@/emulator/ui/resource-preview";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import "@/app/resources/MacResources.css";
import {initializePict} from "@/pict/pict";

export function MacResources({events}: {events: ResourceEvents}) {
    const [search, setSearch] = useState("");
    return (
        <Drawer
            title="Resources"
            titleIconUrl={resourcesIcon}
            contents={() => (
                <DrawerContents>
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
    const {virtualizer, scrollRef} =
        useResourceEventsVirtualizer(resourceEvents);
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
                        {virtualizer.getVirtualItems().map(item => (
                            <li
                                className="MacResources-Row"
                                key={item.key}
                                ref={virtualizer.measureElement}
                                data-index={item.index}
                                aria-posinset={item.index + 1}
                                aria-setsize={resourceEvents.length}
                                style={{top: item.start}}>
                                <ResourceEvent
                                    event={resourceEvents[item.index]}
                                    previews={events.previews}
                                />
                            </li>
                        ))}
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
                    'Combine words, "quoted phrases", type:ICON, id:128, name:"About", file:Finder, app:TeachText, has:preview, and is:icon.'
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
            <div className="MacResources-EventHeader">
                <strong>
                    {event.type} {event.resourceId}
                </strong>
                {event.name && <span>{event.name}</span>}
                <time dateTime={new Date(event.timestamp).toISOString()}>
                    {new Date(event.timestamp).toLocaleTimeString()}
                </time>
            </div>
            <div>
                {formatResourceEventSource(event)}
                {" · "}
                {event.data.byteLength.toLocaleString()} bytes
            </div>
            {event.processName && <div>Loaded by {event.processName}</div>}
            {hasResourcePreview(event) ? (
                <ResourcePreview event={event} previews={previews} />
            ) : (
                <pre>{hexSnippet(event.data)}</pre>
            )}
        </div>
    );
}

function useResourceEventsVirtualizer(events: readonly ResourceLoadEvent[]) {
    return useVirtualizedList({
        count: events.length,
        getItemKey: useCallback(index => events[index].id, [events]),
        estimateSize: () => 140,
        overscan: 5,
    });
}

const HEX_SNIPPET_BYTES = 64;
const HEX_BYTES_PER_LINE = 16;

function hexSnippet(data: Uint8Array): string {
    const lines: string[] = [];
    const length = Math.min(data.byteLength, HEX_SNIPPET_BYTES);
    for (let offset = 0; offset < length; offset += HEX_BYTES_PER_LINE) {
        const bytes = data.subarray(
            offset,
            Math.min(offset + HEX_BYTES_PER_LINE, length)
        );
        lines.push(
            Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join(
                " "
            )
        );
    }
    if (data.byteLength > length) {
        lines.push("…");
    }
    return lines.join("\n");
}

import {useRef, useState} from "react";
import * as varz from "@/lib/varz";
import {Drawer, DrawerContents} from "@/controls/Drawer";
import {ResourceEventList} from "@/app/resources/ResourceEventList";
import {ResourceDetail} from "@/app/resources/ResourceDetail";
import {type ResourceEvents as ResourceEventsStore} from "@/emulator/ui/resource-events";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import resourcesIcon from "@/Images/Resources.png";
import "@/app/resources/MacResources.css";

export function MacResources({events}: {events: ResourceEventsStore}) {
    const [search, setSearch] = useState("");

    const recordedVarz = useRef(false);
    const handleExpandedChange = (expanded: boolean) => {
        if (expanded && !recordedVarz.current) {
            varz.increment("resources_shown");
            recordedVarz.current = true;
        }
    };

    return (
        <Drawer
            title="Resources"
            titleIconUrl={resourcesIcon}
            contents={() => (
                <DrawerContents className="MacResources-Contents">
                    <ResourceEvents
                        events={events}
                        search={search}
                        onSearchChange={setSearch}
                    />
                </DrawerContents>
            )}
            onExpandedChange={handleExpandedChange}
        />
    );
}

export function ResourceEvents({
    events,
    search,
    onSearchChange,
}: {
    events: ResourceEventsStore;
    search: string;
    onSearchChange: (value: string) => void;
}) {
    const [selectedEvent, setSelectedEvent] = useState<ResourceLoadEvent>();
    return (
        <div
            className="ResourceEvents"
            onKeyDown={event => event.stopPropagation()}
            onKeyUp={event => event.stopPropagation()}>
            <ResourceEventList
                events={events}
                search={search}
                onSearchChange={onSearchChange}
                onSelect={setSelectedEvent}
                hidden={selectedEvent !== undefined}
            />
            {selectedEvent && (
                <ResourceDetail
                    event={selectedEvent}
                    previews={events.previews}
                    onBack={() => setSelectedEvent(undefined)}
                />
            )}
        </div>
    );
}

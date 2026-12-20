import {useState} from "react";
import {Drawer, DrawerContents} from "@/controls/Drawer";
import {ResourceEventList} from "@/app/resources/ResourceEventList";
import {ResourceDetail} from "@/app/resources/ResourceDetail";
import {type ResourceEvents as ResourceEventsStore} from "@/emulator/ui/resource-events";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import resourcesIcon from "@/Images/Resources.png";
import "@/app/resources/MacResources.css";

export function MacResources({events}: {events: ResourceEventsStore}) {
    const [search, setSearch] = useState("");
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

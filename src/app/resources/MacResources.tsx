import {useCallback, useRef, useState} from "react";
import * as varz from "@/lib/varz";
import {Drawer, DrawerContents} from "@/controls/Drawer";
import {ResourceEventList} from "@/app/resources/ResourceEventList";
import {ResourceDetail} from "@/app/resources/ResourceDetail";
import {ResourceNavigationProvider} from "@/app/resources/useResourceNavigation";
import {type ResourceEventsStore} from "@/emulator/ui/resource-events";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import resourcesIcon from "@/Images/Resources.png";
import "@/app/resources/MacResources.css";

export function MacResources({store}: {store: ResourceEventsStore}) {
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
                        store={store}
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
    store,
    search,
    onSearchChange,
    initialEvent,
    onBackToEvents,
}: {
    store: ResourceEventsStore;
    search: string;
    onSearchChange: (value: string) => void;
    initialEvent?: ResourceLoadEvent;
    onBackToEvents?: () => void;
}) {
    const {history, openResource, goBack} = useNavigationHistory(
        initialEvent,
        onBackToEvents
    );
    return (
        <div
            className="ResourceEvents"
            onKeyDown={event => event.stopPropagation()}
            onKeyUp={event => event.stopPropagation()}>
            <ResourceEventList
                store={store}
                search={search}
                onSearchChange={onSearchChange}
                onSelect={openResource}
            />
            {history.map((event, index) => (
                <ResourceNavigationProvider
                    key={index}
                    value={{event, store, openResource}}>
                    <ResourceDetail
                        event={event}
                        store={store}
                        onBack={goBack}
                    />
                </ResourceNavigationProvider>
            ))}
        </div>
    );
}

function useNavigationHistory(
    initialEvent: ResourceLoadEvent | undefined,
    onBackToEvents: (() => void) | undefined
) {
    const [history, setHistory] = useState<ResourceLoadEvent[]>(
        initialEvent ? [initialEvent] : []
    );
    const openResource = useCallback((event: ResourceLoadEvent) => {
        setHistory(previous =>
            previous.at(-1) === event ? previous : [...previous, event]
        );
    }, []);
    function goBack() {
        if (history.length === 1) {
            onBackToEvents?.();
        }
        setHistory(previous => previous.slice(0, -1));
    }
    return {history, openResource, goBack};
}

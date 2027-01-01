import {
    createContext,
    useContext,
    useSyncExternalStore,
    type PropsWithChildren,
} from "react";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceEventsStore} from "@/emulator/ui/resource-events";

export function useResourceNavigation(reference: ResourceReference): {
    canOpenResource: () => boolean;
    openResource: () => void;
} {
    const navigation = useContext(ResourceNavigationContext);
    if (!navigation) {
        throw new Error(
            "useResourceNavigation must be used within a ResourceNavigationProvider"
        );
    }

    const {event, store, openResource} = navigation;
    const resource = useSyncExternalStore(store.subscribe, () =>
        store.findResource(event, reference.type, reference.resourceId)
    );
    return {
        canOpenResource: () => resource !== undefined,
        openResource: () => {
            if (resource) openResource(resource);
        },
    };
}

export type ResourceReference = {type: string; resourceId: number};

export function ResourceNavigationProvider({
    value,
    children,
}: PropsWithChildren<{value: ResourceNavigation}>) {
    return (
        <ResourceNavigationContext.Provider value={value}>
            {children}
        </ResourceNavigationContext.Provider>
    );
}

type ResourceNavigation = {
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
    openResource: (event: ResourceLoadEvent) => void;
};

// Scope links and cached previews to their own detail view's source file.
const ResourceNavigationContext = createContext<ResourceNavigation | undefined>(
    undefined
);

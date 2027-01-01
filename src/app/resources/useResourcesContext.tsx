import {createContext, useContext, useMemo, useSyncExternalStore} from "react";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceEventsStore} from "@/emulator/ui/resource-events";

/**
 * @fileoverview The resource store and navigation are shared across views.
 * Each lookup takes its own origin so a view can display resources from
 * different files.
 */

export function useResourcesContext(): ResourcesContextValue {
    const resources = useContext(ResourcesContext);
    if (!resources) {
        throw new Error(
            "useResourcesContext must be used within a ResourcesContextProvider"
        );
    }
    return resources;
}

type ResourcesContextValue = {
    store: ResourceEventsStore;
    openResource: (event: ResourceLoadEvent) => void;
};

const ResourcesContext = createContext<ResourcesContextValue | undefined>(
    undefined
);

export function ResourcesContextProvider({
    store,
    openResource,
    children,
}: {
    store: ResourceEventsStore;
    openResource: (event: ResourceLoadEvent) => void;
    children: React.ReactNode;
}) {
    const value = useMemo(() => ({store, openResource}), [store, openResource]);

    return (
        <ResourcesContext.Provider value={value}>
            {children}
        </ResourcesContext.Provider>
    );
}

/**
 * Subscribe to a resource in the origin's source file. If several types are
 * acceptable, the first available one wins, even if it arrives later.
 */
export function useRelatedResource(
    origin: ResourceLoadEvent,
    type: string | readonly string[],
    resourceId: number
): ResourceLoadEvent | undefined {
    const {store} = useResourcesContext();
    const types = typeof type === "string" ? [type] : type;
    return useSyncExternalStore(store.subscribe, () => {
        for (const candidate of types) {
            const resource = store.findResource(origin, candidate, resourceId);
            if (resource) return resource;
        }
    });
}

import {useEffect, useRef, useState, useSyncExternalStore} from "react";
import {useResourcesContext} from "@/app/resources/useResourcesContext";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceEventsStore} from "@/emulator/ui/resource-events";
import {
    hasResourcePreview,
    type ResourcePreviewDependency,
    type ResourcePreviewResult,
} from "@/emulator/ui/resource-preview";

/** Return undefined while rendering, or null when the type has no previewer. */
export function useResourcePreview(
    event: ResourceLoadEvent
): ResourcePreviewResult | null | undefined {
    const {store} = useResourcesContext();
    const generation = hasResourcePreview(event)
        ? store.previews.generate(event)
        : undefined;
    useResourcePreviewDependencies(
        event,
        store,
        generation?.dependencies ?? []
    );
    const preview = generation?.preview ?? null;
    const [resolved, setResolved] = useState<{
        promise: Promise<ResourcePreviewResult>;
        result: ResourcePreviewResult;
    }>();
    useEffect(() => {
        if (!(preview instanceof Promise)) return;
        let cancelled = false;
        void preview.then(result => {
            if (!cancelled) setResolved({promise: preview, result});
        });
        return () => {
            cancelled = true;
        };
    }, [preview]);
    if (!(preview instanceof Promise)) return preview;
    return resolved?.promise === preview ? resolved.result : undefined;
}

function useResourcePreviewDependencies(
    event: ResourceLoadEvent,
    store: ResourceEventsStore,
    dependencies: readonly ResourcePreviewDependency[]
) {
    const snapshot = useRef<(ResourceLoadEvent | undefined)[]>([]);
    useSyncExternalStore(store.subscribe, () => {
        const resources = dependencies.map(({type, resourceId}) =>
            store.findResource(event, type, resourceId)
        );
        const previous = snapshot.current;
        // Keep the snapshot stable even when a generator returns fresh preview
        // and dependency objects on every render, as React previews may do.
        if (
            resources.length !== previous.length ||
            resources.some((resource, index) => resource !== previous[index])
        ) {
            snapshot.current = resources;
        }
        return snapshot.current;
    });
}

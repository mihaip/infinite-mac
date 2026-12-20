import {useEffect, useState} from "react";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    hasResourcePreview,
    type ResourcePreviews,
    type ResourcePreviewResult,
} from "@/emulator/ui/resource-preview";

/** Return undefined while rendering, or null when the type has no previewer. */
export function useResourcePreview(
    event: ResourceLoadEvent,
    previews: ResourcePreviews
) {
    const preview = hasResourcePreview(event) ? previews.generate(event) : null;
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

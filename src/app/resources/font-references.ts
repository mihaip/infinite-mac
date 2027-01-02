import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {BITMAP_FONT_TYPES} from "@/emulator/common/toolbox/resources/bitmap-fonts";
import {bitmapFontDescription} from "@/emulator/common/toolbox/resources/fonts";
import {
    type ResourceEventsStore,
    withSystemFallback,
} from "@/emulator/ui/resource-events";

/**
 * Only link back to a family whose association resolves to this bitmap.
 * Apple's Sys.r defines System file FONDs pointing to ROM fonts, such as
 * Geneva 9 (FONT 393). Either side can be loaded first.
 */
export function findBitmapFontFamily(
    store: ResourceEventsStore,
    event: ResourceLoadEvent
): ResourceLoadEvent | undefined {
    const {events} = store.getSnapshot();
    let sharedFamily: ResourceLoadEvent | undefined;
    let otherFamily: ResourceLoadEvent | undefined;
    for (let i = events.length - 1; i >= 0; i--) {
        const family = events[i];
        if (family.type !== "FOND") continue;
        if (store.findResource(family, "FOND", family.resourceId) !== family) {
            continue;
        }
        if (!bitmapFontDescription(family.data, event.resourceId)) continue;

        // A file can reference a shared bitmap even when the bitmap's own
        // search path doesn't include that file. Follow the FOND link forward.
        const font = store.findResource(
            withSystemFallback(family),
            BITMAP_FONT_TYPES,
            event.resourceId
        );
        if (font !== event) continue;

        if (store.findResource(event, "FOND", family.resourceId) === family) {
            return family;
        }
        if (family.isSystem || family.isRom) {
            sharedFamily ??= family;
        } else {
            otherFamily ??= family;
        }
    }
    return sharedFamily ?? otherFamily;
}

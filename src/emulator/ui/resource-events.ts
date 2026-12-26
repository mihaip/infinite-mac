import {
    type ResourceEventsMessage,
    type ResourceLoadEvent,
} from "@/emulator/common/resource-events";
import {parseSearchQuery, type SearchTerm} from "@/lib/search";
import {isIconResource} from "@/emulator/common/toolbox/resources/icons";
import {hasResourceStructure} from "@/emulator/ui/resource-structure";
import {
    hasResourcePreview,
    ResourcePreviews,
} from "@/emulator/ui/resource-preview";

export class ResourceEventsStore {
    #index = new ResourceIndex();
    readonly previews = new ResourcePreviews(this.#index);

    findResource(
        origin: ResourceLoadEvent,
        type: string,
        resourceId: number
    ): ResourceLoadEvent | undefined {
        return this.#index.findResource(origin, type, resourceId);
    }

    append(message: ResourceEventsMessage) {
        const events = [...this.#snapshot.events, ...message.events];
        const start = Math.max(0, events.length - RESOURCE_EVENT_LIMIT);
        for (const event of message.events) this.#index.add(event);
        for (let index = 0; index < start; index++) {
            this.#index.remove(events[index]);
        }
        this.#snapshot = {
            events: start ? events.slice(start) : events,
            discardedCount: this.#snapshot.discardedCount + start,
            oversizedCount:
                this.#snapshot.oversizedCount + message.oversizedCount,
            unavailableCount:
                this.#snapshot.unavailableCount + message.unavailableCount,
        };
        this.#notify();
    }

    clear() {
        this.#index.clear();
        this.previews.clear();
        this.#snapshot = emptySnapshot();
        this.#notify();
    }

    getSnapshot = () => this.#snapshot;

    subscribe = (listener: () => void) => {
        this.#listeners.add(listener);
        return () => {
            this.#listeners.delete(listener);
        };
    };

    #snapshot = emptySnapshot();
    #listeners = new Set<() => void>();

    #notify() {
        for (const listener of this.#listeners) {
            listener();
        }
    }
}

export class ResourceIndex {
    add(event: ResourceLoadEvent) {
        const key = resourceKey(event, event.type, event.resourceId);
        if (key !== undefined) {
            this.#resourcesByKey.set(key, event);
        }
    }

    remove(event: ResourceLoadEvent) {
        const key = resourceKey(event, event.type, event.resourceId);
        if (key !== undefined && this.#resourcesByKey.get(key) === event) {
            this.#resourcesByKey.delete(key);
        }
    }

    /**
     * Resolve a reference within the originating resource's source file.
     */
    findResource(
        origin: ResourceLoadEvent,
        type: string,
        resourceId: number
    ): ResourceLoadEvent | undefined {
        const key = resourceKey(origin, type, resourceId);
        return key === undefined ? undefined : this.#resourcesByKey.get(key);
    }

    clear() {
        this.#resourcesByKey.clear();
    }

    #resourcesByKey = new Map<string, ResourceLoadEvent>();
}

function resourceKey(
    origin: ResourceLoadEvent,
    type: string,
    resourceId: number
): string | undefined {
    if (origin.isRom) return JSON.stringify(["rom", type, resourceId]);
    if (!origin.file?.path) return undefined;
    return JSON.stringify([
        "file",
        origin.file.volume?.creationDate,
        origin.file.path,
        type,
        resourceId,
    ]);
}

export function createResourceEventSearchPredicate(
    query: string
): (event: ResourceLoadEvent) => boolean {
    const terms = parseSearchQuery(query);
    // Captured events are immutable. Reuse matches as new events are appended.
    const results = new WeakMap<ResourceLoadEvent, boolean>();
    return event => {
        const cached = results.get(event);
        if (cached !== undefined) {
            return cached;
        }
        let text: string | undefined;
        let source: string | undefined;
        function matchesTerm(term: SearchTerm): boolean {
            switch (term.operator) {
                case undefined:
                    text ??= [
                        `${event.type.trimEnd()} ${event.resourceId}`,
                        event.name,
                        formatResourceEventSource(event),
                        event.processName,
                    ]
                        .join("\n")
                        .toLowerCase();
                    return text.includes(term.value);
                case "type":
                    return (
                        event.type.toLowerCase().trimEnd() ===
                        term.value.trimEnd()
                    );
                case "id":
                    return String(event.resourceId) === term.value;
                case "name":
                    return (
                        event.name?.toLowerCase().includes(term.value) ?? false
                    );
                case "file":
                    source ??= formatResourceEventSource(event).toLowerCase();
                    return source.includes(term.value);
                case "app":
                case "program":
                    return (
                        event.processName?.toLowerCase().includes(term.value) ??
                        false
                    );
                case "has":
                    return (
                        term.value === "preview" &&
                        (hasResourcePreview(event) ||
                            hasResourceStructure(event))
                    );
                case "is":
                    return (
                        (term.value === "icon" && isIconResource(event.type)) ||
                        (term.value === "startup" && event.isStartup === true)
                    );
                default:
                    return false;
            }
        }
        const matches = terms.every(term =>
            term.negated ? !matchesTerm(term) : matchesTerm(term)
        );
        results.set(event, matches);
        return matches;
    };
}

export function formatResourceEventSource(event: ResourceLoadEvent): string {
    if (event.isRom) {
        return "ROM";
    }
    let source = event.file?.path ?? event.file?.name ?? "Source unavailable";
    if (!event.file?.path && event.file?.volume?.name) {
        source += ` (${event.file.volume.name})`;
    }
    return source;
}

export function formatResourceEventProgram(event: ResourceLoadEvent): string {
    return (
        event.processName ??
        (event.isStartup ? "System startup" : "Unknown program")
    );
}

const RESOURCE_EVENT_LIMIT = 10_000;

type ResourceEventsSnapshot = {
    events: readonly ResourceLoadEvent[];
    discardedCount: number;
    oversizedCount: number;
    unavailableCount: number;
};

function emptySnapshot(): ResourceEventsSnapshot {
    return {
        events: [],
        discardedCount: 0,
        oversizedCount: 0,
        unavailableCount: 0,
    };
}

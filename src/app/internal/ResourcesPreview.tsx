import {useEffect, useState, type ChangeEvent} from "react";
import {AppearanceProvider} from "@/controls/Appearance";
import {DrawerContents, DrawersContainer} from "@/controls/Drawer";
import {Input} from "@/controls/Input";
import {Select} from "@/controls/Select";
import {ResourceEvents} from "@/app/resources/MacResources";
import {ResourceEventsStore} from "@/emulator/ui/resource-events";
import {ToastProvider} from "@/lib/toast";
import {iso} from "@/lib/iso";
import {
    RESOURCE_PREVIEW_SAMPLES,
    resourceFromFile,
    type ResourcePreviewSample,
} from "@/app/internal/resource-preview-samples";
import "@/app/internal/ResourcesPreview.css";

export default function ResourcesPreview() {
    const [appearance, setAppearance] = useState<PreviewAppearance>("Platinum");
    const isSystem7 = appearance === "System 7";
    const [resource, setResource] = useState<ResourcePreviewSample | undefined>(
        () => {
            const sampleId = iso().location.searchParams.get("sample");
            return sampleId === "custom"
                ? undefined
                : (RESOURCE_PREVIEW_SAMPLES.find(
                      sample => sample.id === sampleId
                  ) ?? RESOURCE_PREVIEW_SAMPLES[0]);
        }
    );
    const [revision, setRevision] = useState(0);
    const [view, setView] = useState<ResourcePreviewView>(() =>
        iso().location.searchParams.get("view") === "detail"
            ? "detail"
            : "events"
    );
    const [customResource, setCustomResource] =
        useState<ResourcePreviewSample>();
    const [error, setError] = useState("");
    const [toastText, setToastText] = useState("");
    const sampleId = resource?.id ?? "custom";

    useEffect(() => {
        const url = new URL(iso().location.href);
        url.searchParams.set("view", view);
        url.searchParams.set("sample", sampleId);
        history.replaceState({}, "", url);
    }, [view, sampleId]);

    function selectResource(resource: ResourcePreviewSample | undefined) {
        setResource(resource);
        setRevision(previous => previous + 1);
        setError("");
        setToastText("");
    }

    function selectView(view: ResourcePreviewView) {
        // Explicit view switches restart the session; Back only updates the setting.
        setView(view);
        setRevision(previous => previous + 1);
    }

    async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.currentTarget.files?.[0];
        // Allow choosing the same file again after editing it externally.
        event.currentTarget.value = "";
        if (!file) return;
        setError("");
        try {
            const resource = await resourceFromFile(file);
            setCustomResource(resource);
            selectResource(resource);
        } catch (error) {
            console.error("Could not read resource file", file.name, error);
            setError(`Could not read ${file.name}: ${String(error)}`);
        }
    }

    return (
        <AppearanceProvider appearance="Platinum">
            <ToastProvider value={setToastText}>
                <main className="ResourcesPreview">
                    <aside className="ResourcesPreview-Controls">
                        <h1>Resources</h1>
                        <fieldset className="ResourcesPreview-View">
                            <legend>View</legend>
                            <label>
                                <input
                                    type="radio"
                                    name="resource-view"
                                    checked={view === "events"}
                                    onChange={() => selectView("events")}
                                />
                                Events
                            </label>
                            <label>
                                <input
                                    type="radio"
                                    name="resource-view"
                                    checked={view === "detail"}
                                    onChange={() => selectView("detail")}
                                />
                                Detail
                            </label>
                        </fieldset>
                        <label>
                            Appearance
                            <Select
                                value={appearance}
                                onChange={event =>
                                    setAppearance(
                                        event.currentTarget
                                            .value as PreviewAppearance
                                    )
                                }>
                                {APPEARANCES.map(appearance => (
                                    <option key={appearance}>
                                        {appearance}
                                    </option>
                                ))}
                            </Select>
                        </label>
                        <label>
                            Sample
                            <Select
                                value={sampleId}
                                onChange={event => {
                                    const id = event.currentTarget.value;
                                    selectResource(
                                        id === "custom"
                                            ? customResource
                                            : RESOURCE_PREVIEW_SAMPLES.find(
                                                  sample => sample.id === id
                                              )!
                                    );
                                }}>
                                {RESOURCE_PREVIEW_SAMPLES.map(sample => (
                                    <option key={sample.id} value={sample.id}>
                                        {sample.label}
                                    </option>
                                ))}
                                <option value="custom">
                                    {customResource?.label ?? "Custom file"}
                                </option>
                            </Select>
                        </label>
                        <label>
                            Open resource file
                            <span className="ResourcesPreview-FileHint">
                                Open a .data export from the inspector, or any
                                file containing raw resource data.
                            </span>
                            <input
                                type="file"
                                onChange={event => void handleFileChange(event)}
                            />
                        </label>
                        {resource?.id === "custom" && (
                            <label>
                                Resource type
                                <Input
                                    type="text"
                                    value={resource.type}
                                    placeholder="e.g. cicn"
                                    maxLength={4}
                                    spellCheck={false}
                                    onChange={event => {
                                        const updated = {
                                            ...resource,
                                            type: event.currentTarget.value,
                                        };
                                        setCustomResource(updated);
                                        selectResource(updated);
                                    }}
                                />
                            </label>
                        )}
                        {!resource ? (
                            <p>
                                Choose a resource file to inspect. Files need to
                                be selected again after a page reload.
                            </p>
                        ) : (
                            !resource.type && (
                                <p>
                                    Enter the four-character resource type to
                                    show the resource.
                                </p>
                            )
                        )}
                        {error && (
                            <p className="ResourcesPreview-Error">{error}</p>
                        )}
                        <output>{toastText}</output>
                    </aside>
                    <section className="ResourcesPreview-Drawer">
                        <AppearanceProvider
                            appearance={isSystem7 ? "Classic" : appearance}
                            variant={isSystem7 ? "System7" : undefined}>
                            <DrawersContainer placement="right">
                                <DrawerContents className="MacResources-Contents">
                                    <ResourceSession
                                        key={revision}
                                        resource={resource}
                                        view={view}
                                        onViewChange={setView}
                                    />
                                </DrawerContents>
                            </DrawersContainer>
                        </AppearanceProvider>
                    </section>
                </main>
            </ToastProvider>
        </AppearanceProvider>
    );
}

const APPEARANCES = ["Classic", "System 7", "Platinum"] as const;
type PreviewAppearance = (typeof APPEARANCES)[number];

function ResourceSession({
    resource,
    view,
    onViewChange,
}: {
    resource: ResourcePreviewSample | undefined;
    view: ResourcePreviewView;
    onViewChange: (view: ResourcePreviewView) => void;
}) {
    const [search, setSearch] = useState("");
    const [store] = useState(() => {
        const store = new ResourceEventsStore();
        if (resource?.type) {
            const file = {refNum: 1, path: `Resources:${resource.label}`};
            const resources = [resource, ...(resource.relatedResources ?? [])];
            store.append({
                type: "emulator_resource_events",
                oversizedCount: 0,
                unavailableCount: 0,
                events: resources.map((resource, index) => ({
                    id: index + 1,
                    timestamp: Date.now(),
                    type: resource.type.padEnd(4, " "),
                    resourceId: resource.resourceId,
                    name: resource.name,
                    data: resource.data,
                    processName: "Resource Preview",
                    file,
                })),
            });
        }
        return store;
    });
    const initialEvent =
        view === "detail" ? store.getSnapshot().events[0] : undefined;
    if (view === "detail" && !initialEvent) {
        return (
            <p className="ResourcesPreview-Empty">
                Choose a resource file and enter its type to see the detail
                view.
            </p>
        );
    }
    return (
        <ResourceEvents
            store={store}
            search={search}
            onSearchChange={setSearch}
            initialEvent={initialEvent}
            onBackToEvents={() => onViewChange("events")}
        />
    );
}

type ResourcePreviewView = "events" | "detail";

import {useCallback, useMemo, useRef, type ReactNode} from "react";
import {useToast} from "@/lib/toast";
import {Button} from "@/controls/Button";
import {Select} from "@/controls/Select";
import {HexView, type HexViewHandle} from "@/controls/HexView";
import {saveAs} from "file-saver";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {DrawerHeader} from "@/controls/Drawer";
import {ResourceIcon} from "@/app/resources/ResourceIcon";
import {RESOURCE_TYPE_DESCRIPTIONS} from "@/app/resources/type-descriptions";
import {ResourceStructure} from "@/app/resources/ResourceStructure";
import {resourceStructure} from "@/emulator/ui/resource-structure";
import {
    ResourcePreview,
    ResourcePreviewMetadata,
} from "@/app/resources/ResourcePreview";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {formatByteSize} from "@/lib/strings";
import {ResourceByteSelectionProvider} from "@/app/resources/useResourceByteSelection";
import {useResourcePreview} from "@/app/resources/useResourcePreview";
import {
    formatResourceEventProgram,
    formatResourceEventSource,
    type ResourceEventsStore,
} from "@/emulator/ui/resource-events";
import {
    hasResourcePreview,
    type ResourcePreviewDownload,
} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceDetail.css";

export function ResourceDetail({
    event,
    store,
    onBack,
}: {
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
    onBack: () => void;
}) {
    const appearance = useAppearance();
    const hexView = useRef<HexViewHandle>(null);
    const selectBytes = useCallback((offset: number, length: number) => {
        hexView.current!.selectBytes(offset, length);
    }, []);
    const timestamp = new Date(event.timestamp);
    const structure = useMemo(() => resourceStructure(event), [event]);
    const typeDescription = RESOURCE_TYPE_DESCRIPTIONS[event.type];
    return (
        <div
            className={classNames(
                "ResourceDetail",
                `ResourceDetail-${appearance}`
            )}>
            <DrawerHeader className="ResourceDetail-Header">
                <Button onClick={onBack}>‹ Back</Button>
                <div className="ResourceDetail-Heading">
                    <h2>
                        {event.type} {event.resourceId}
                    </h2>
                    {event.name && <div>{event.name}</div>}
                </div>
                <div className="ResourceDetail-Type">
                    {typeDescription && <span>{typeDescription}</span>}
                    <ResourceIcon type={event.type} />
                </div>
            </DrawerHeader>
            <div className="ResourceDetail-Contents" role="region" tabIndex={0}>
                <dl className="ResourceDetail-Metadata">
                    <dt>Source</dt>
                    <dd>{formatResourceEventSource(event)}</dd>
                    <dt>Program</dt>
                    <dd>{formatResourceEventProgram(event)}</dd>
                    <dt>Size</dt>
                    <dd>{formatByteSize(event.data.byteLength)}</dd>
                    <dt>Loaded</dt>
                    <dd>
                        <time dateTime={timestamp.toISOString()}>
                            {timestamp.toLocaleString()}
                        </time>
                    </dd>
                </dl>
                <ResourceByteSelectionProvider value={selectBytes}>
                    {hasResourcePreview(event) && (
                        <ResourceDetailSection
                            title="Preview"
                            action={
                                <>
                                    <ResourcePreviewMetadata
                                        event={event}
                                        store={store}
                                    />
                                    <ResourcePreviewActions
                                        event={event}
                                        store={store}
                                    />
                                </>
                            }>
                            <ResourcePreview event={event} store={store} />
                        </ResourceDetailSection>
                    )}
                    {structure && (
                        <ResourceDetailSection
                            title="Structure"
                            className="ResourceDetail-Structure">
                            <ResourceStructure
                                {...structure}
                                event={event}
                                store={store}
                            />
                        </ResourceDetailSection>
                    )}
                </ResourceByteSelectionProvider>
                <ResourceDetailSection
                    title="Raw"
                    className="ResourceDetail-Raw"
                    action={<ResourceRawActions event={event} />}>
                    <HexView ref={hexView} data={event.data} />
                </ResourceDetailSection>
            </div>
        </div>
    );
}

function ResourceDetailSection({
    title,
    action,
    className,
    children,
}: {
    title: string;
    action?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section className={className}>
            <div className="ResourceDetail-SectionHeader">
                <h3>{title}</h3>
                {action}
            </div>
            {children}
        </section>
    );
}

function ResourceRawActions({event}: {event: ResourceLoadEvent}) {
    const showToast = useToast();
    const handleDownloadResource = () => {
        try {
            saveAs(
                new Blob([event.data.slice()], {
                    type: "application/octet-stream",
                }),
                `${resourceFileName(event)}.data`
            );
            showToast("Resource downloaded.");
        } catch (err) {
            console.error("Could not download resource", err);
            showToast("Could not download resource.");
        }
    };
    return (
        <Select
            className="ResourceDetail-Actions"
            noLabel
            value=""
            onChange={handleDownloadResource}>
            <option value="" disabled hidden />
            <option value="download">Download Resource</option>
        </Select>
    );
}

function ResourcePreviewActions({
    event,
    store,
}: {
    event: ResourceLoadEvent;
    store: ResourceEventsStore;
}) {
    const showToast = useToast();
    const preview = useResourcePreview(event, store);
    if (preview?.type === "react" && preview.download) {
        return (
            <ResourcePreviewDownloadActions
                event={event}
                download={preview.download}
            />
        );
    }
    if (preview?.type !== "image" || !preview.images.length) return null;
    const {images} = preview;
    const handleAction = async (value: string) => {
        const [action, imageIndex] = value.split(":");
        const index = Number(imageIndex);
        const image = images[index];
        try {
            const blob = fetch(image.src).then(response => response.blob());
            if (action === "copy") {
                // Pass the promise so Safari retains the click's user activation.
                await navigator.clipboard.write([
                    new ClipboardItem({"image/png": blob}),
                ]);
                showToast("Image copied to clipboard.");
            } else {
                const suffix = images.length > 1 ? `-${index + 1}` : "";
                saveAs(await blob, `${resourceFileName(event)}${suffix}.png`);
                showToast("Image downloaded.");
            }
        } catch (error) {
            console.error(
                `Could not ${action} resource image`,
                {type: event.type, id: event.resourceId, image: index + 1},
                error
            );
            showToast(
                action === "copy"
                    ? "Could not copy image."
                    : "Could not download image."
            );
        }
    };
    return (
        <Select
            className="ResourceDetail-Actions"
            noLabel
            value=""
            onChange={changeEvent => {
                void handleAction(changeEvent.currentTarget.value);
            }}>
            <option value="" disabled hidden />
            {images.length === 1 ? (
                <>
                    <option value="copy:0">Copy Image</option>
                    <option value="download:0">Download Image</option>
                </>
            ) : (
                images.map((image, index) => (
                    <optgroup
                        key={index}
                        label={`Image ${index + 1} (${image.width}×${image.height})`}>
                        <option value={`copy:${index}`}>Copy Image</option>
                        <option value={`download:${index}`}>
                            Download Image
                        </option>
                    </optgroup>
                ))
            )}
        </Select>
    );
}

function ResourcePreviewDownloadActions({
    event,
    download,
}: {
    event: ResourceLoadEvent;
    download: ResourcePreviewDownload;
}) {
    const showToast = useToast();
    return (
        <Select
            className="ResourceDetail-Actions"
            noLabel
            value=""
            onChange={async () => {
                try {
                    saveAs(
                        await download.getBlob(),
                        `${resourceFileName(event)}.${download.extension}`
                    );
                    showToast(`${download.label} downloaded.`);
                } catch (error) {
                    console.error(
                        "Could not download resource preview",
                        {type: event.type, id: event.resourceId},
                        error
                    );
                    showToast(
                        `Could not download ${download.label.toLowerCase()}.`
                    );
                }
            }}>
            <option value="" disabled hidden />
            <option value="download">Download {download.label}</option>
        </Select>
    );
}

function resourceFileName(event: ResourceLoadEvent): string {
    const name = `${event.type.trimEnd()} ${event.resourceId}${event.name ? ` ${event.name}` : ""}`;
    return name.replaceAll(/[\\/:]/g, "-");
}

import {useToast} from "@/lib/toast";
import {Button} from "@/controls/Button";
import {Select} from "@/controls/Select";
import {saveAs} from "file-saver";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import {DrawerHeader} from "@/controls/Drawer";
import {ResourceIcon} from "@/app/resources/ResourceIcon";
import {
    ResourcePreview,
    ResourcePreviewMetadata,
} from "@/app/resources/ResourcePreview";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {formatByteSize} from "@/lib/strings";
import {useResourcePreview} from "@/app/resources/useResourcePreview";
import {
    formatResourceEventProgram,
    formatResourceEventSource,
} from "@/emulator/ui/resource-events";
import {
    hasResourcePreview,
    type ResourcePreviews,
} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceDetail.css";
import "@/controls/Input.css";

export function ResourceDetail({
    event,
    previews,
    onBack,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
    onBack: () => void;
}) {
    const appearance = useAppearance();
    const timestamp = new Date(event.timestamp);
    return (
        <div
            className={classNames(
                "ResourceDetail",
                `ResourceDetail-${appearance}`
            )}>
            <DrawerHeader className="ResourceDetail-Header">
                <Button onClick={onBack}>‹ Back</Button>
                <ResourceIcon type={event.type} />
                <div className="ResourceDetail-Heading">
                    <h2>
                        {event.type} {event.resourceId}
                    </h2>
                    {event.name && <div>{event.name}</div>}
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
                {hasResourcePreview(event) && (
                    <section className="ResourceDetail-Preview">
                        <div className="ResourceDetail-SectionHeader">
                            <h3>Preview</h3>
                            <ResourcePreviewMetadata
                                event={event}
                                previews={previews}
                            />
                            <ResourcePreviewActions
                                event={event}
                                previews={previews}
                            />
                        </div>
                        <ResourcePreview event={event} previews={previews} />
                    </section>
                )}
                <section className="ResourceDetail-Raw">
                    <div className="ResourceDetail-SectionHeader">
                        <h3>Raw</h3>
                        <ResourceRawActions event={event} />
                    </div>
                    <pre
                        className={classNames("Input", `Input-${appearance}`)}
                        tabIndex={0}>
                        {hexSnippet(event.data)}
                    </pre>
                    {event.data.byteLength > HEX_PREVIEW_BYTE_LIMIT && (
                        <p>
                            Showing the first{" "}
                            {formatByteSize(HEX_PREVIEW_BYTE_LIMIT)} of{" "}
                            {formatByteSize(event.data.byteLength)}.
                        </p>
                    )}
                </section>
            </div>
        </div>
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
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const showToast = useToast();
    const preview = useResourcePreview(event, previews);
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

function resourceFileName(event: ResourceLoadEvent): string {
    const name = `${event.type.trimEnd()} ${event.resourceId}${event.name ? ` ${event.name}` : ""}`;
    return name.replaceAll(/[\\/:]/g, "-");
}

function hexSnippet(data: Uint8Array): string {
    const lines: string[] = [];
    const length = Math.min(data.byteLength, HEX_PREVIEW_BYTE_LIMIT);
    for (let offset = 0; offset < length; offset += HEX_BYTES_PER_LINE) {
        const bytes = data.subarray(
            offset,
            Math.min(offset + HEX_BYTES_PER_LINE, length)
        );
        const hex = Array.from(
            bytes,
            (byte, i) => byte.toString(16).padStart(2, "0") + (i % 2 ? " " : "")
        ).join("");
        const ascii = Array.from(bytes, byte =>
            byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : "."
        ).join("");
        lines.push(
            `${offset.toString(16).padStart(6, "0")}  ${hex.padEnd(Math.ceil(HEX_BYTES_PER_LINE * 2.5))} ${ascii}`
        );
    }
    return lines.join("\n");
}

const HEX_PREVIEW_BYTE_LIMIT = 1024;
const HEX_BYTES_PER_LINE = 20;

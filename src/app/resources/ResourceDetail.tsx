import {Button} from "@/controls/Button";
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
            <div
                className="ResourceDetail-Contents"
                role="region"
                aria-label="Resource details"
                tabIndex={0}>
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
                    <section
                        className="ResourceDetail-Preview"
                        aria-label="Preview">
                        <div className="ResourceDetail-PreviewHeader">
                            <h3>Preview</h3>
                            <ResourcePreviewMetadata
                                event={event}
                                previews={previews}
                            />
                        </div>
                        <ResourcePreview event={event} previews={previews} />
                    </section>
                )}
                <section className="ResourceDetail-Hex">
                    <h3>Hex</h3>
                    <pre
                        className={classNames("Input", `Input-${appearance}`)}
                        tabIndex={0}
                        aria-label="Resource bytes">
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

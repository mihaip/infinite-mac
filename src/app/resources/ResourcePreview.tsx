import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    registerResourcePreviewer,
    type ResourcePreviews,
    type ResourcePreviewImage,
    type ResourcePreviewResult,
    hasResourcePreview,
} from "@/emulator/ui/resource-preview";
import {
    decodeStandardIcons,
    decodeCicn,
    standardIconMaskType,
    STANDARD_ICON_TYPES,
} from "@/emulator/common/toolbox/icons";
import "@/app/resources/ResourcePreview.css";
import {decodeCursor} from "@/emulator/common/toolbox/cursors";
import {
    decodePatterns,
    PATTERN_TYPES,
} from "@/emulator/common/toolbox/patterns";
import {useEffect, useState} from "react";
import classNames from "classnames";
import {decodePict} from "@/pict/pict";
import {ResourceIcon} from "@/app/resources/ResourceIcon";
import {ImageWell} from "@/controls/ImageWell";

export function ResourcePreview({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = useResourcePreview(event, previews);
    if (preview === null) return null;
    if (preview === undefined) {
        return <div>Rendering preview…</div>;
    }
    switch (preview.type) {
        case "image":
            return (
                <ResourcePreviewImages event={event} images={preview.images} />
            );
        case "react":
            return preview.element;
        case "error":
            return <ResourcePreviewError message={preview.message} />;
    }
}

export function ResourceThumbnail({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = useResourcePreview(event, previews);
    return (
        <span className="ResourceThumbnail">
            {preview?.type === "image" && preview.images[0] ? (
                <ResourcePreviewBitmap
                    image={preview.images[0]}
                    alt={`${event.type} ${event.resourceId}`}
                    thumbnail
                />
            ) : (
                <ResourceIcon
                    type={event.type}
                    title={
                        preview === undefined
                            ? "Rendering preview…"
                            : preview?.type === "error"
                              ? preview.message
                              : "No bitmap preview available"
                    }
                />
            )}
        </span>
    );
}

export function ResourcePreviewMetadata({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = useResourcePreview(event, previews);
    if (preview?.type !== "image" || !preview.images.length) return null;
    const dimensions = [
        ...new Set(
            preview.images.map(({width, height}) => `${width}×${height}`)
        ),
    ].join(", ");
    return (
        <span className="ResourcePreviewMetadata">
            {dimensions}
            {preview.images.length > 1 &&
                `, ${preview.images.length.toLocaleString()} images`}
        </span>
    );
}

/** Return undefined while rendering, or null when the type has no previewer. */
function useResourcePreview(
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

function ResourcePreviewImages({
    event,
    images,
}: {
    event: ResourceLoadEvent;
    images: readonly ResourcePreviewImage[];
}) {
    return (
        <div className="ResourcePreviewImages">
            {images.map((image, index) => (
                <ResourcePreviewBitmap
                    key={index}
                    image={image}
                    alt={`${event.type} ${event.resourceId}${
                        images.length > 1 ? `, image ${index + 1}` : ""
                    }`}
                />
            ))}
        </div>
    );
}

function ResourcePreviewBitmap({
    image,
    alt,
    thumbnail = false,
}: {
    image: ResourcePreviewImage;
    alt: string;
    thumbnail?: boolean;
}) {
    const scale = thumbnail
        ? Math.min(
              THUMBNAIL_SIZE / image.width,
              THUMBNAIL_SIZE / image.height,
              1
          )
        : 1;
    const bitmap = (
        <span
            className={classNames("ResourcePreviewBitmap-Image", {
                "ResourcePreviewBitmap-Image-Checkerboard": !thumbnail,
                "ResourcePreviewBitmap-Image-Downscaled": scale < 1,
            })}>
            <img
                src={image.src}
                width={image.width * scale}
                height={image.height * scale}
                alt={alt}
            />
            {image.hotspot && !thumbnail && (
                <span
                    className="ResourcePreviewBitmap-Hotspot"
                    style={{
                        left: `${((image.hotspot.x + 0.5) / image.width) * 100}%`,
                        top: `${((image.hotspot.y + 0.5) / image.height) * 100}%`,
                    }}>
                    ×
                </span>
            )}
        </span>
    );
    return thumbnail ? (
        <span className="ResourcePreviewBitmap">{bitmap}</span>
    ) : (
        <ImageWell className="ResourcePreviewBitmap">{bitmap}</ImageWell>
    );
}

const THUMBNAIL_SIZE = 32;

STANDARD_ICON_TYPES.map(iconType =>
    registerResourcePreviewer(iconType, {
        type: "bitmap",
        generator(event, context) {
            const maskType = standardIconMaskType(event.type);
            const mask = maskType
                ? context.findResource(maskType, event.resourceId)
                : undefined;
            return decodeStandardIcons(event, mask?.data);
        },
    })
);

registerResourcePreviewer("CURS", {
    type: "bitmap",
    generator: decodeCursor,
});

for (const patternType of PATTERN_TYPES) {
    registerResourcePreviewer(patternType, {
        type: "bitmap",
        generator: decodePatterns,
    });
}
registerResourcePreviewer("cicn", {type: "bitmap", generator: decodeCicn});

registerResourcePreviewer("PICT", {
    type: "bitmap",
    generator({data}) {
        const bitmap = decodePict(data);
        return bitmap instanceof Promise
            ? bitmap.then(image => [image])
            : [bitmap];
    },
});

function ResourcePreviewError({message}: {message: string}) {
    return (
        <div className="ResourcePreviewError">
            Could not render preview: {message}
        </div>
    );
}

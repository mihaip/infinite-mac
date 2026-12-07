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
import {decodePict} from "@/pict/pict";
import unknownResourceIcon from "@/Images/ResEdit/Unknown.png";

export function ResourcePreview({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = useResourcePreview(event, previews);
    if (!preview) {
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
    return (
        <div className="ResourceThumbnail">
            {hasResourcePreview(event) ? (
                <ResourceThumbnailContents event={event} previews={previews} />
            ) : (
                <ResourceThumbnailFallback message="No preview available" />
            )}
        </div>
    );
}

function ResourceThumbnailContents({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = useResourcePreview(event, previews);
    if (preview?.type === "image" && preview.images[0]) {
        return (
            <ResourcePreviewBitmap
                image={preview.images[0]}
                alt={`${event.type} ${event.resourceId}`}
                maxSize={THUMBNAIL_SIZE}
                showHotspot={false}
            />
        );
    }
    return (
        <ResourceThumbnailFallback
            message={
                !preview
                    ? "Rendering preview…"
                    : preview.type === "error"
                      ? preview.message
                      : "No bitmap preview available"
            }
        />
    );
}

function ResourceThumbnailFallback({message}: {message: string}) {
    return (
        <img
            className="ResourceThumbnail-Fallback"
            src={unknownResourceIcon}
            width={THUMBNAIL_SIZE}
            height={THUMBNAIL_SIZE}
            alt={message}
            title={message}
        />
    );
}

function useResourcePreview(
    event: ResourceLoadEvent,
    previews: ResourcePreviews
) {
    const preview = previews.generate(event);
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
    maxSize,
    showHotspot = true,
}: {
    image: ResourcePreviewImage;
    alt: string;
    maxSize?: number;
    showHotspot?: boolean;
}) {
    const scale = maxSize
        ? Math.min(maxSize / image.width, maxSize / image.height, 1)
        : 1;
    return (
        <div
            className={
                maxSize
                    ? "ResourcePreviewBitmap ResourcePreviewBitmap-Thumbnail"
                    : "ResourcePreviewBitmap"
            }>
            <div className="ResourcePreviewBitmap-Image">
                <img
                    src={image.src}
                    width={image.width * scale}
                    height={image.height * scale}
                    alt={alt}
                />
                {image.hotspot && showHotspot && (
                    <span
                        className="ResourcePreviewBitmap-Hotspot"
                        style={{
                            left: (image.hotspot.x + 0.5) * scale,
                            top: (image.hotspot.y + 0.5) * scale,
                        }}>
                        ×
                    </span>
                )}
            </div>
        </div>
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

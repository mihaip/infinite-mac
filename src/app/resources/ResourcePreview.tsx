import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    registerResourcePreviewer,
    type ResourcePreviews,
    type ResourcePreviewImage,
    type ResourcePreviewResult,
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
}: {
    image: ResourcePreviewImage;
    alt: string;
}) {
    const scale =
        image.width <= MAX_SCALED_BITMAP_SIZE &&
        image.height <= MAX_SCALED_BITMAP_SIZE
            ? PREVIEW_SCALE
            : 1;
    return (
        <div className="ResourcePreviewBitmap">
            <div className="ResourcePreviewBitmap-Image">
                <img
                    src={image.src}
                    width={image.width * scale}
                    height={image.height * scale}
                    alt={alt}
                />
                {image.hotspot && (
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

const PREVIEW_SCALE = 2;
const MAX_SCALED_BITMAP_SIZE = 32;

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

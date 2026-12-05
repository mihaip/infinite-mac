import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    registerResourcePreviewer,
    type ResourcePreviews,
    type ResourcePreviewImage,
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

export function ResourcePreview({
    event,
    previews,
}: {
    event: ResourceLoadEvent;
    previews: ResourcePreviews;
}) {
    const preview = previews.generate(event);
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
                <div className="ResourcePreviewImages-Frame" key={index}>
                    <div className="ResourcePreviewImages-Bitmap">
                        <img
                            src={image.src}
                            width={image.width * PREVIEW_SCALE}
                            height={image.height * PREVIEW_SCALE}
                            alt={`${event.type} ${event.resourceId}${
                                images.length > 1 ? `, image ${index + 1}` : ""
                            }`}
                        />
                        {image.hotspot && (
                            <span
                                className="ResourcePreviewImages-Hotspot"
                                style={{
                                    left:
                                        (image.hotspot.x + 0.5) * PREVIEW_SCALE,
                                    top:
                                        (image.hotspot.y + 0.5) * PREVIEW_SCALE,
                                }}>
                                ×
                            </span>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

const PREVIEW_SCALE = 2;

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

function ResourcePreviewError({message}: {message: string}) {
    return (
        <div className="ResourcePreviewError">
            Could not render preview: {message}
        </div>
    );
}

import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    registerResourcePreviewer,
    generateResourcePreview,
    type ResourcePreviewImage,
} from "@/emulator/ui/resource-preview";
import {
    decodeMonochromeIcons,
    MONOCHROME_ICON_TYPES,
} from "@/emulator/common/toolbox/icons";
import "@/app/resources/ResourcePreview.css";

export function ResourcePreview({event}: {event: ResourceLoadEvent}) {
    const preview = generateResourcePreview(event);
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
                <img
                    key={index}
                    src={image.src}
                    width={image.width * PREVIEW_SCALE}
                    height={image.height * PREVIEW_SCALE}
                    alt={`${event.type} ${event.resourceId}${
                        images.length > 1 ? `, image ${index + 1}` : ""
                    }`}
                />
            ))}
        </div>
    );
}

const PREVIEW_SCALE = 2;

MONOCHROME_ICON_TYPES.map(iconType =>
    registerResourcePreviewer(iconType, {
        type: "bitmap",
        generator: event => decodeMonochromeIcons(iconType, event.data),
    })
);

function ResourcePreviewError({message}: {message: string}) {
    return (
        <div className="ResourcePreviewError">
            Could not render preview: {message}
        </div>
    );
}

import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    registerResourcePreviewer,
    type ResourcePreviewImage,
} from "@/emulator/ui/resource-preview";
import {
    decodeStandardIcons,
    decodeCicn,
    standardIconMaskType,
    STANDARD_ICON_TYPES,
} from "@/emulator/common/toolbox/resources/icons";
import "@/app/resources/ResourcePreview.css";
import {
    driverSegment,
    hasDriverCode,
} from "@/emulator/common/toolbox/resources/drivers";
import {
    codeSegment,
    isClassic68KCode,
    STANDALONE_CODE_TYPES,
} from "@/emulator/common/toolbox/resources/code";
import {decodeCursor} from "@/emulator/common/toolbox/resources/cursors";
import {
    decodePatterns,
    PATTERN_TYPES,
} from "@/emulator/common/toolbox/resources/patterns";
import classNames from "classnames";
import {decodePict} from "@/pict/pict";
import {ResourceIcon} from "@/app/resources/ResourceIcon";
import {ImageWell} from "@/controls/ImageWell";
import {useResourcePreview} from "@/app/resources/useResourcePreview";
import {createCodePreview} from "@/app/resources/ResourceCodePreview";
import {createSoundPreview} from "@/app/resources/ResourceSoundPreview";
import {ResourcePreviewError} from "@/app/resources/ResourcePreviewError";
import {createFontPreview} from "@/app/resources/ResourceFontPreview";
import {BITMAP_FONT_TYPES} from "@/emulator/common/toolbox/resources/bitmap-fonts";
import {decodeSystemErrorIcons} from "@/emulator/common/toolbox/resources/system-errors";

export function ResourcePreview({event}: {event: ResourceLoadEvent}) {
    const preview = useResourcePreview(event);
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
    size = THUMBNAIL_SIZE,
}: {
    event: ResourceLoadEvent;
    size?: number;
}) {
    const preview = useResourcePreview(event);
    return (
        <span className="ResourceThumbnail" style={{width: size, height: size}}>
            {preview?.type === "image" && preview.images[0] ? (
                <ResourcePreviewBitmap
                    image={preview.images[0]}
                    alt={`${event.type} ${event.resourceId}`}
                    thumbnail={size}
                />
            ) : preview?.type === "react" && preview.thumbnail ? (
                preview.thumbnail
            ) : (
                <ResourceIcon
                    type={event.type}
                    title={
                        preview === undefined
                            ? "Rendering preview…"
                            : preview?.type === "error"
                              ? preview.message
                              : undefined
                    }
                />
            )}
        </span>
    );
}

export function ResourcePreviewMetadata({
    event,
    detail = false,
}: {
    event: ResourceLoadEvent;
    detail?: boolean;
}) {
    const preview = useResourcePreview(event);
    if (preview?.type === "react") {
        const metadata = detail
            ? (preview.detailMetadata ?? preview.metadata)
            : preview.metadata;
        if (!metadata) return null;
        return <span className="ResourcePreviewMetadata">{metadata}</span>;
    }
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

export function ResourcePreviewBitmap({
    image,
    alt,
    thumbnail,
}: {
    image: ResourcePreviewImage;
    alt: string;
    thumbnail?: number;
}) {
    const scale = thumbnail
        ? Math.min(thumbnail / image.width, thumbnail / image.height, 1)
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
        <span className="ResourcePreviewBitmap ResourcePreviewBitmap-Thumbnail">
            {bitmap}
        </span>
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
registerResourcePreviewer("DSAT", {
    type: "bitmap",
    generator: decodeSystemErrorIcons,
});

registerResourcePreviewer("PICT", {
    type: "bitmap",
    generator({data}) {
        const bitmap = decodePict(data);
        return bitmap instanceof Promise
            ? bitmap.then(image => [image])
            : [bitmap];
    },
});

for (const type of BITMAP_FONT_TYPES) {
    registerResourcePreviewer(type, {
        type: "react",
        supports: event => event.data.length > 0,
        generator: createFontPreview,
    });
}

registerResourcePreviewer("snd ", {
    type: "react",
    generator: createSoundPreview,
});

registerResourcePreviewer("CODE", {
    type: "react",
    supports: event => event.resourceId !== 0,
    generator: event => createCodePreview(event, codeSegment),
});
registerResourcePreviewer("DRVR", {
    type: "react",
    supports: event => hasDriverCode(event.data),
    generator: event => createCodePreview(event, driverSegment),
});
for (const type of STANDALONE_CODE_TYPES) {
    registerResourcePreviewer(type, {
        type: "react",
        supports: event => isClassic68KCode(event.data),
        generator: event => createCodePreview(event),
    });
}

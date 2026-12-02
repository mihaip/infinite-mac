import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ReactElement} from "react";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";

type ResourcePreviewer =
    | {
          type: "bitmap";
          generator: (event: ResourceLoadEvent) => DecodedBitmap[];
      }
    | {type: "react"; generator: (event: ResourceLoadEvent) => ReactElement};

const previewers = new Map<string, ResourcePreviewer>();

export function registerResourcePreviewer(
    type: string,
    previewer: ResourcePreviewer
) {
    previewers.set(type, previewer);
}

export function hasResourcePreview(event: ResourceLoadEvent): boolean {
    return previewers.has(event.type);
}

export function generateResourcePreview(
    event: ResourceLoadEvent
):
    | {type: "image"; images: readonly ResourcePreviewImage[]}
    | {type: "react"; element: ReactElement}
    | {type: "error"; message: string} {
    const previewer = previewers.get(event.type);
    if (!previewer) {
        throw new Error(
            `Resource type ${event.type} does not have a previewer registered`
        );
    }

    try {
        switch (previewer.type) {
            case "bitmap":
                return {
                    type: "image",
                    images: generateResourceBitmapPreview(
                        event,
                        previewer.generator
                    ),
                };
            case "react":
                return {
                    type: "react",
                    element: previewer.generator(event),
                };
        }
    } catch (err) {
        return {
            type: "error",
            message: String(err),
        };
    }
}

export type ResourcePreviewImage = {
    width: number;
    height: number;
    src: string;
    hotspot?: DecodedBitmap["hotspot"];
};

function generateResourceBitmapPreview(
    event: ResourceLoadEvent,
    generator: (event: ResourceLoadEvent) => DecodedBitmap[]
): readonly ResourcePreviewImage[] {
    const cached = bitmapPreviews.get(event);
    if (cached) {
        return cached;
    }
    const previews = generator(event).map(generateBitmapImage);
    bitmapPreviews.set(event, previews);
    return previews;
}

const bitmapPreviews = new WeakMap<ResourceLoadEvent, ResourcePreviewImage[]>();

function generateBitmapImage({
    width,
    height,
    hotspot,
    rgba,
}: DecodedBitmap): ResourcePreviewImage {
    // TODO: consider OffscreenCanvas and convertToBlob() if we're OK with
    // async conversion
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
        throw new Error("Could not create icon canvas context");
    }
    const image = context.createImageData(width, height);
    image.data.set(rgba);
    context.putImageData(image, 0, 0);
    return {
        width,
        height,
        src: canvas.toDataURL(),
        hotspot,
    };
}

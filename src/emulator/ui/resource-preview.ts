import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ReactElement} from "react";

type ResourcePreviewer =
    | {
          type: "bitmap";
          generator: (event: ResourceLoadEvent) => ResourcePreviewBitmap[];
      }
    | {type: "react"; generator: (event: ResourceLoadEvent) => ReactElement};

type ResourcePreviewBitmap = {
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
};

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
};

function generateResourceBitmapPreview(
    event: ResourceLoadEvent,
    generator: (event: ResourceLoadEvent) => ResourcePreviewBitmap[]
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

function generateBitmapImage(
    bitmap: ResourcePreviewBitmap
): ResourcePreviewImage {
    // TODO: consider OffscreenCanvas and convertToBlob() if we're OK with
    // async conversion
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) {
        throw new Error("Could not create icon canvas context");
    }
    const image = context.createImageData(bitmap.width, bitmap.height);
    image.data.set(bitmap.rgba);
    context.putImageData(image, 0, 0);
    return {
        width: bitmap.width,
        height: bitmap.height,
        src: canvas.toDataURL(),
    };
}

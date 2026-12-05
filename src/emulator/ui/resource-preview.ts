import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ReactElement} from "react";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";
import {type ResourceIndex} from "@/emulator/ui/resource-events";

type ResourcePreviewer =
    | {
          type: "bitmap";
          generator: ResourcePreviewerGenerator<DecodedBitmap[]>;
      }
    | {
          type: "react";
          generator: ResourcePreviewerGenerator<ReactElement>;
      };

type ResourcePreviewerGenerator<T> = (
    event: ResourceLoadEvent,
    context: ResourcePreviewContext
) => T;

/** Look up related resources in the originating resource's source. */
type ResourcePreviewContext = {
    findResource(
        type: string,
        resourceId: number
    ): ResourceLoadEvent | undefined;
};

export function registerResourcePreviewer(
    type: string,
    previewer: ResourcePreviewer
) {
    previewers.set(type, previewer);
}

export function hasResourcePreview(event: ResourceLoadEvent): boolean {
    return previewers.has(event.type);
}

export class ResourcePreviews {
    constructor(private resources: ResourceIndex) {}

    generate(event: ResourceLoadEvent): ResourcePreviewResult {
        const cached = this.#previews.get(event);
        if (cached) {
            return cached;
        }
        const previewer = previewers.get(event.type);
        if (!previewer) {
            throw new Error(
                `Resource type ${event.type} does not have a previewer registered`
            );
        }
        const context: ResourcePreviewContext = {
            findResource: (type, resourceId) =>
                this.resources.findResource(event, type, resourceId),
        };
        const preview = generatePreview(event, previewer, context);
        this.#previews.set(event, preview);
        return preview;
    }

    clear() {
        this.#previews = new WeakMap();
    }

    #previews = new WeakMap<ResourceLoadEvent, ResourcePreviewResult>();
}

type ResourcePreviewResult =
    | {type: "image"; images: readonly ResourcePreviewImage[]}
    | {type: "react"; element: ReactElement}
    | {type: "error"; message: string};

export type ResourcePreviewImage = {
    width: number;
    height: number;
    src: string;
    hotspot?: DecodedBitmap["hotspot"];
};

const previewers = new Map<string, ResourcePreviewer>();

function generatePreview(
    event: ResourceLoadEvent,
    previewer: ResourcePreviewer,
    context: ResourcePreviewContext
): ResourcePreviewResult {
    try {
        switch (previewer.type) {
            case "bitmap":
                return {
                    type: "image",
                    images: previewer
                        .generator(event, context)
                        .map(generateBitmapImage),
                };
            case "react":
                return {
                    type: "react",
                    element: previewer.generator(event, context),
                };
        }
    } catch (err) {
        return {type: "error", message: String(err)};
    }
}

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

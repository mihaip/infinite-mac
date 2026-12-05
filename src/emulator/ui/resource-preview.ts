import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ReactElement} from "react";
import {type DecodedBitmap} from "@/emulator/common/toolbox/bitmap-decoding";
import {type ResourceIndex} from "@/emulator/ui/resource-events";

type ResourcePreviewer =
    | {
          type: "bitmap";
          generator: ResourcePreviewerGenerator<
              DecodedBitmap[] | Promise<DecodedBitmap[]>
          >;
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

    generate(event: ResourceLoadEvent): ResourcePreviewOutput {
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
        // Pending work must not repopulate a new cache after clear().
        const cache = this.#previews;
        cache.set(event, preview);
        if (preview instanceof Promise) {
            void preview.then(result => cache.set(event, result));
        }
        return preview;
    }

    clear() {
        this.#previews = new WeakMap();
    }

    #previews = new WeakMap<ResourceLoadEvent, ResourcePreviewOutput>();
}

type ResourcePreviewOutput =
    | ResourcePreviewResult
    | Promise<ResourcePreviewResult>;

export type ResourcePreviewResult =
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
): ResourcePreviewOutput {
    try {
        switch (previewer.type) {
            case "bitmap": {
                const bitmaps = previewer.generator(event, context);
                return bitmaps instanceof Promise
                    ? bitmaps.then(generateBitmapPreview).catch(previewError)
                    : generateBitmapPreview(bitmaps);
            }
            case "react":
                return {
                    type: "react",
                    element: previewer.generator(event, context),
                };
        }
    } catch (err) {
        return previewError(err);
    }
}

function generateBitmapPreview(
    bitmaps: DecodedBitmap[]
): ResourcePreviewResult {
    return {type: "image", images: bitmaps.map(generateBitmapImage)};
}

function previewError(error: unknown): ResourcePreviewResult {
    return {type: "error", message: String(error)};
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

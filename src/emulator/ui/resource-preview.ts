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
          supports?: (event: ResourceLoadEvent) => boolean;
          generator: ResourcePreviewerGenerator<ResourceReactPreview>;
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
): void {
    previewers.set(type, previewer);
}

export function hasResourcePreview(event: ResourceLoadEvent): boolean {
    return !!previewerForEvent(event);
}

export function hasResourceBitmapPreview({type}: {type: string}): boolean {
    return previewers.get(type)?.type === "bitmap";
}

export class ResourcePreviews {
    constructor(private resources: ResourceIndex) {}

    generate(event: ResourceLoadEvent): ResourcePreviewGeneration {
        const cached = this.#previews.get(event);
        if (
            cached?.dependencies.every(
                ({type, resourceId, resource}) =>
                    this.resources.findResource(event, type, resourceId) ===
                    resource
            )
        ) {
            return cached;
        }
        const previewer = previewerForEvent(event);
        if (!previewer) {
            throw new Error(
                `Resource type ${event.type} does not have a previewer registered`
            );
        }
        const dependencies: ResourcePreviewDependency[] = [];
        const context: ResourcePreviewContext = {
            findResource: (type, resourceId) => {
                const resource = this.resources.findResource(
                    event,
                    type,
                    resourceId
                );
                // Remember missing resources too, so a mask captured later
                // invalidates the preview that was rendered without it.
                dependencies.push({type, resourceId, resource});
                return resource;
            },
        };
        const preview = generatePreview(event, previewer, context);
        // Pending work must not repopulate a new cache after clear().
        const cachedPreview = {preview, dependencies};
        this.#previews.set(event, cachedPreview);
        if (preview instanceof Promise) {
            void preview.then(result => (cachedPreview.preview = result));
        }
        return cachedPreview;
    }

    clear() {
        this.#previews = new WeakMap();
    }

    #previews = new WeakMap<ResourceLoadEvent, ResourcePreviewGeneration>();
}

export type ResourcePreviewDependency = {
    type: string;
    resourceId: number;
    resource: ResourceLoadEvent | undefined;
};

type ResourcePreviewGeneration = {
    preview: ResourcePreviewOutput;
    dependencies: readonly ResourcePreviewDependency[];
};

type ResourcePreviewOutput =
    | ResourcePreviewResult
    | Promise<ResourcePreviewResult>;

export type ResourcePreviewResult =
    | {type: "image"; images: readonly ResourcePreviewImage[]}
    | ({type: "react"} & ResourceReactPreview)
    | {type: "error"; message: string};

export type ResourceReactPreview = {
    element: ReactElement;
    thumbnail?: ReactElement;
    metadata?: string;
    detailMetadata?: ReactElement;
    download?: ResourcePreviewDownload;
};

export type ResourcePreviewDownload = {
    getBlob: () => Blob | Promise<Blob>;
    extension: string;
    label: string;
};

export type ResourcePreviewImage = {
    width: number;
    height: number;
    src: string;
    hotspot?: DecodedBitmap["hotspot"];
};

const previewers = new Map<string, ResourcePreviewer>();

function previewerForEvent(event: ResourceLoadEvent) {
    const previewer = previewers.get(event.type);
    if (
        previewer?.type === "react" &&
        previewer.supports &&
        !previewer.supports(event)
    ) {
        return undefined;
    }
    return previewer;
}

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
                    ...previewer.generator(event, context),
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

export function generateBitmapImage({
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

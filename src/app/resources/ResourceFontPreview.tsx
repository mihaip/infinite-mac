import {
    useId,
    useMemo,
    useState,
    useSyncExternalStore,
    type CSSProperties,
} from "react";
import classNames from "classnames";
import {Clickable} from "@/controls/Clickable";
import {DisclosureTriangle} from "@/controls/DisclosureTriangle";
import {Input} from "@/controls/Input";
import {Inset} from "@/controls/Inset";
import {ImageWell} from "@/controls/ImageWell";
import {Select} from "@/controls/Select";
import {useResourceByteSelection} from "@/app/resources/useResourceByteSelection";
import {ResourcePreviewError} from "@/app/resources/ResourcePreviewError";
import {ResourceLink} from "@/app/resources/ResourceLink";
import {findBitmapFontFamily} from "@/app/resources/font-references";
import {bitmapFontDescription} from "@/emulator/common/toolbox/resources/fonts";
import {
    useRelatedResource,
    useResourcesContext,
} from "@/app/resources/useResourcesContext";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {
    type BitmapFont,
    type BitmapGlyph,
    decodeFontBitmap,
    fontIdParts,
    glyphForCharacter,
    parseBitmapFont,
    readFontHeader,
} from "@/emulator/common/toolbox/resources/bitmap-fonts";
import {FieldReader} from "@/emulator/common/toolbox/resources/fields";
import {
    generateBitmapImage,
    type ResourceReactPreview,
} from "@/emulator/ui/resource-preview";
import "@/app/resources/ResourceFontPreview.css";

export function createFontPreview(
    event: ResourceLoadEvent
): ResourceReactPreview {
    const {depth} = readFontHeader(new FieldReader(event.data));
    const size = event.type === "FONT" ? fontIdParts(event.resourceId).size : 0;
    const points = size ? `${size} pt` : undefined;
    const bits = depth > 1 ? `${depth}-bit` : undefined;
    const metadata = [points, bits].filter(Boolean).join(" · ");

    return {
        metadata,
        detailMetadata: (
            <FontMetadata event={event} bits={bits} fallback={metadata} />
        ),
        element: <ResourceFontPreview event={event} />,
    };
}

function ResourceFontPreview({event}: {event: ResourceLoadEvent}) {
    const result = useFontImage(event);
    if (typeof result === "string") {
        return <ResourcePreviewError message={result} />;
    }
    const {font, image} = result;
    const style = {
        "--font-bitmap": `url("${image.src}")`,
        "--font-bitmap-width": image.width,
        "--font-bitmap-height": image.height,
    } as CSSProperties;
    return (
        <div className="ResourceFontPreview" style={style}>
            <FontSample font={font} />
            <GlyphInspector font={font} />
        </div>
    );
}

function useFontImage(event: ResourceLoadEvent) {
    const colors = useRelatedResource(event, "fctb", event.resourceId);
    return useMemo(() => {
        try {
            const font = parseBitmapFont(event.data);
            const bitmap = decodeFontBitmap(font, colors?.data);
            const image = generateBitmapImage(bitmap);
            return {font, image};
        } catch (error) {
            return String(error);
        }
    }, [event, colors]);
}

function FontMetadata({
    event,
    bits,
    fallback,
}: {
    event: ResourceLoadEvent;
    bits?: string;
    fallback: string;
}) {
    const {store} = useResourcesContext();
    const family = useSyncExternalStore(store.subscribe, () =>
        findBitmapFontFamily(store, event)
    );
    if (!family) return fallback;
    const name = family.name ?? `FOND ${family.resourceId}`;
    const description = [
        bitmapFontDescription(family.data, event.resourceId),
        bits,
    ]
        .filter(Boolean)
        .join(" · ");
    return (
        <>
            Part of the{" "}
            <ResourceLink resource={family}>{name} family</ResourceLink>
            {` (${description})`}
        </>
    );
}

function FontSample({font}: {font: BitmapFont}) {
    const textId = useId();
    const [text, setText] = useState(
        "The quick brown fox jumps over the lazy dog."
    );
    const [zoom, setZoom] = useState(1);

    // Keep spaces in the bitmapped font and allow wrapping between words.
    const words = text
        .split(/(?<= )/)
        .map(word =>
            Array.from(word, character => glyphForCharacter(font, character))
        );

    return (
        <>
            <div className="ResourceFontPreview-Sample">
                <span
                    className="ResourceFontPreview-Lines"
                    style={{
                        rowGap: font.leading * zoom,
                        minHeight: font.height * zoom,
                        // A line can start with a glyph that overhangs its origin.
                        paddingLeft: Math.max(0, -font.kernMax) * zoom,
                    }}>
                    {words.map((word, index) => (
                        <span className="ResourceFontPreview-Word" key={index}>
                            {word.map((glyph, i) => (
                                <span
                                    key={i}
                                    title={glyph.label}
                                    style={{width: glyph.advanceWidth * zoom}}>
                                    <Glyph glyph={glyph} zoom={zoom} />
                                </span>
                            ))}
                        </span>
                    ))}
                </span>
            </div>
            <div className="ResourceFontPreview-Controls">
                <label htmlFor={textId}>Text:</label>
                <Input
                    id={textId}
                    value={text}
                    title="Sample text"
                    spellCheck={false}
                    onChange={event => setText(event.currentTarget.value)}
                />
                @
                <Select
                    value={zoom}
                    title="Magnification"
                    onChange={event =>
                        setZoom(Number(event.currentTarget.value))
                    }>
                    {[1, 2, 3, 4].map(scale => (
                        <option key={scale} value={scale}>
                            {scale}×
                        </option>
                    ))}
                </Select>
            </div>
        </>
    );
}

function GlyphInspector({font}: {font: BitmapFont}) {
    const glyphs = font.glyphs.filter(glyph => !glyph.missing);
    // The final missing glyph has no character code of its own.
    const count = glyphs.length - 1;
    const [index, setIndex] = useState(() =>
        glyphs.indexOf(glyphForCharacter(font, "A"))
    );
    const selectBytes = useResourceByteSelection();
    const widest = glyphs.reduce((max, glyph) => Math.max(max, glyph.width), 0);
    return (
        <DisclosureTriangle
            className="ResourceFontPreview-Inspector"
            summary={<strong>{count} characters</strong>}>
            <Inset
                flush
                className="ResourceFontPreview-Grid"
                style={{"--glyph-width": `${widest}px`} as CSSProperties}>
                {glyphs.map((item, i) => (
                    <Clickable
                        key={item.offset}
                        title={item.label}
                        className={classNames("ResourceFontPreview-Cell", {
                            "ResourceFontPreview-Selected": i === index,
                        })}
                        onClick={() => {
                            setIndex(i);
                            selectBytes(item.offset, 2);
                        }}>
                        <Glyph glyph={item} zoom={1} />
                    </Clickable>
                ))}
            </Inset>
            <GlyphMetrics font={font} glyph={glyphs[index]} />
        </DisclosureTriangle>
    );
}

function GlyphMetrics({font, glyph}: {font: BitmapFont; glyph: BitmapGlyph}) {
    const {advanceWidth, leftSideBearing, width} = glyph;
    const rightSideBearing = advanceWidth - leftSideBearing - width;
    const zoom = Math.max(
        1,
        Math.floor(
            GLYPH_PREVIEW_SIZE / Math.max(font.height, width, advanceWidth)
        )
    );
    return (
        <div className="ResourceFontPreview-Metrics">
            <ImageWell>
                <span
                    className="ResourceFontPreview-Advance"
                    style={{
                        width: advanceWidth * zoom,
                        height: font.height * zoom,
                        marginLeft: Math.max(0, -leftSideBearing * zoom),
                        marginRight: Math.max(0, -rightSideBearing * zoom),
                    }}>
                    <Glyph glyph={glyph} zoom={zoom} />
                    <span
                        className="ResourceFontPreview-Baseline"
                        style={{top: font.ascent * zoom}}
                    />
                </span>
            </ImageWell>
            <div>
                <strong>{glyph.label}</strong>
                <div>
                    Advance width {advanceWidth} px · Image width {width} px
                </div>
                <div>
                    Left-side bearing {leftSideBearing} px · Right-side bearing{" "}
                    {rightSideBearing} px
                </div>
                <div>Bitmap location {glyph.x} px</div>
                {glyph.fractionalWidth !== undefined && (
                    <div>Fractional width {glyph.fractionalWidth} px</div>
                )}
                {glyph.imageHeight !== undefined && (
                    <div>
                        Top {glyph.imageTop} px · Image height{" "}
                        {glyph.imageHeight} px
                    </div>
                )}
            </div>
        </div>
    );
}

function Glyph({glyph, zoom}: {glyph: BitmapGlyph; zoom: number}) {
    return (
        <span
            className="ResourceFontPreview-Glyph"
            style={
                {
                    "--zoom": zoom,
                    width: glyph.width * zoom,
                    left: glyph.leftSideBearing * zoom,
                    "--glyph-x": `${-glyph.x * zoom}px`,
                } as CSSProperties
            }
        />
    );
}

const GLYPH_PREVIEW_SIZE = 80;

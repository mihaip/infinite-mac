import {
    createContext,
    type CSSProperties,
    type PropsWithChildren,
    type ReactElement,
    useCallback,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import "@/controls/ScreenFrameLayout.css";

type ScreenFrameLayoutEdge = "bottom" | "right";
const ScreenFrameLayoutContext = createContext<
    ((edge: ScreenFrameLayoutEdge, size: number) => void) | null
>(null);

/** Centers a screen frame, moving it only as far as needed to clear open panels. */
export function ScreenFrameLayout({
    screenFrame,
    scale = 1,
    children,
}: PropsWithChildren<{screenFrame: ReactElement; scale?: number}>) {
    const [insets, setInsets] = useState({bottom: 0, right: 0});
    const frameRef = useRef<HTMLDivElement>(null);
    const [frameSize, setFrameSize] = useState({width: 0, height: 0});
    useLayoutEffect(() => {
        const element = frameRef.current!;
        const measure = () => {
            setFrameSize({
                width: element.offsetWidth,
                height: element.offsetHeight,
            });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element, {box: "border-box"});
        return () => observer.disconnect();
    }, []);
    const setInset = useCallback(
        (edge: ScreenFrameLayoutEdge, size: number) => {
            setInsets(previous =>
                previous[edge] === size ? previous : {...previous, [edge]: size}
            );
        },
        []
    );
    return (
        <ScreenFrameLayoutContext.Provider value={setInset}>
            <div
                className="ScreenFrameLayout"
                style={
                    {
                        "--screen-frame-layout-width": `${frameSize.width * scale}px`,
                        "--screen-frame-layout-height": `${frameSize.height * scale}px`,
                        "--screen-frame-layout-bottom": insets.bottom
                            ? `calc(${insets.bottom}px + var(--screen-frame-layout-panel-gap))`
                            : "0px",
                        "--screen-frame-layout-right": insets.right
                            ? `calc(${insets.right}px + var(--screen-frame-layout-panel-gap))`
                            : "0px",
                    } as CSSProperties
                }>
                <div
                    className="ScreenFrameLayout-Frame"
                    ref={frameRef}
                    style={{transform: `scale(${scale})`}}>
                    {screenFrame}
                </div>
                {children}
            </div>
        </ScreenFrameLayoutContext.Provider>
    );
}

/** Measures one active panel per edge; CSS handles the frame's placement. */
export function useScreenFrameLayoutInset(
    edge: ScreenFrameLayoutEdge,
    active = true
) {
    const ref = useRef<HTMLDivElement>(null);
    const setInset = useContext(ScreenFrameLayoutContext);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!active || !element || !setInset) {
            return;
        }
        const measure = () => {
            const {width, height} = element.getBoundingClientRect();
            setInset(edge, edge === "bottom" ? height : width);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element, {box: "border-box"});
        return () => {
            observer.disconnect();
            setInset(edge, 0);
        };
    }, [active, edge, setInset]);
    return ref;
}

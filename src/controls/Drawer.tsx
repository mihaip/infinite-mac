import {
    createContext,
    type PropsWithChildren,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import {
    appearanceClassNames,
    appearanceSystemFont,
    useAppearance,
    useAppearanceVariant,
} from "@/controls/Appearance";
import classNames from "classnames";
import {Placard} from "@/controls/Placard";
import "@/controls/Drawer.css";
import {useScreenFrameLayoutInset} from "@/controls/ScreenFrameLayout";

const DrawerContainerContext = createContext({
    anyDrawerExpanded: false,
    setAnyDrawerExpanded: (expanded: boolean) => {},
});

export function DrawersContainer({
    children,
    placement = "bottom",
}: PropsWithChildren<{placement?: "bottom" | "right"}>) {
    const [anyDrawerExpanded, setAnyDrawerExpanded] = useState(false);
    const insetRef = useScreenFrameLayoutInset(placement, anyDrawerExpanded);
    return (
        <DrawerContainerContext.Provider
            value={{anyDrawerExpanded, setAnyDrawerExpanded}}>
            <div
                ref={insetRef}
                className={classNames("Drawers-Container", {
                    "Drawers-Container-Right": placement === "right",
                })}>
                {children}
            </div>
        </DrawerContainerContext.Provider>
    );
}

export function Drawer({
    title,
    titleClassName,
    titleIconUrl,
    titleIconSmoothScale,
    contents,
    onExpandedChange,
}: {
    title: string;
    titleClassName?: string;
    titleIconUrl: string;
    titleIconSmoothScale?: boolean;
    contents: (collapse: () => void) => ReactNode;
    onExpandedChange?: (expanded: boolean) => void;
}) {
    const {anyDrawerExpanded, setAnyDrawerExpanded} = useContext(
        DrawerContainerContext
    );
    const [expanded, setExpanded] = useState(false);
    const toggleExpanded = useCallback(() => {
        setExpanded(!expanded);
        setAnyDrawerExpanded(!expanded);
    }, [expanded, setAnyDrawerExpanded]);
    const collapse = useCallback(() => {
        setExpanded(false);
        setAnyDrawerExpanded(false);
    }, [setAnyDrawerExpanded]);
    useEffect(() => onExpandedChange?.(expanded), [onExpandedChange, expanded]);

    const appearance = useAppearance();
    const className = classNames("Drawer", `Drawer-${appearance}`, {
        "Drawer-Expanded": expanded,
    });

    return (
        <div className={className} hidden={anyDrawerExpanded && !expanded}>
            <div
                className={classNames(
                    "Drawer-Title",
                    titleClassName,
                    appearanceSystemFont(appearance)
                )}
                onClick={toggleExpanded}>
                <div
                    className={classNames("Drawer-Title-Icon", {
                        "Smooth-Scale": titleIconSmoothScale,
                    })}
                    style={{
                        backgroundImage: `url(${titleIconUrl})`,
                    }}
                />
                <span className="Drawer-Title-Label">{title}</span>
            </div>
            {expanded && contents(collapse)}
        </div>
    );
}

/**
 * Size the panel along its opening axis with `--drawer-contents-size`.
 */
export function DrawerContents({
    children,
    className,
}: PropsWithChildren<{className?: string}>) {
    const appearance = useAppearance();
    const variant = useAppearanceVariant();
    return (
        <div
            className={classNames(
                "Drawer-Contents",
                `Drawer-Contents-${appearance}`,
                appearanceClassNames(appearance, variant),
                className
            )}>
            {children}
        </div>
    );
}

export function DrawerHeader({
    children,
    className,
}: PropsWithChildren<{className?: string}>) {
    return (
        <Placard className={classNames("Drawer-Header", className)}>
            {children}
        </Placard>
    );
}

export function DrawerList({
    children,
    className,
}: PropsWithChildren<{className?: string}>) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames(
                "Drawer-List",
                `Drawer-List-${appearance}`,
                className
            )}>
            {children}
        </div>
    );
}

export function DrawerListCategory({
    title,
    children,
}: PropsWithChildren<{title: string}>) {
    return (
        <div className="Drawer-List-Category">
            <h3>{title}</h3>
            <div className="Drawer-List-Category-Contents">{children}</div>
        </div>
    );
}

export function DrawerLoading() {
    return <div className="Drawer-Loading">Loading…</div>;
}

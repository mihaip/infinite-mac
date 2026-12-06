import {
    createContext,
    type PropsWithChildren,
    type ReactNode,
    useCallback,
    useContext,
    useState,
} from "react";
import {appearanceSystemFont, useAppearance} from "@/controls/Appearance";
import classNames from "classnames";
import {Placard} from "@/controls/Placard";
import "@/controls/Drawer.css";

const DrawerContainerContext = createContext({
    anyDrawerExpanded: false,
    setAnyDrawerExpanded: (expanded: boolean) => {},
});

export function DrawersContainer({
    children,
    placement = "bottom",
}: PropsWithChildren<{placement?: "bottom" | "right"}>) {
    const [anyDrawerExpanded, setAnyDrawerExpanded] = useState(false);
    return (
        <DrawerContainerContext.Provider
            value={{anyDrawerExpanded, setAnyDrawerExpanded}}>
            <div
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
}: {
    title: string;
    titleClassName?: string;
    titleIconUrl: string;
    titleIconSmoothScale?: boolean;
    contents: (collapse: () => void) => ReactNode;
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

export function DrawerContents({
    children,
    tall,
}: PropsWithChildren<{tall?: boolean}>) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames(
                "Drawer-Contents",
                `Drawer-Contents-${appearance}`,
                {
                    "Drawer-Contents-Tall": tall,
                }
            )}>
            {children}
        </div>
    );
}

export function DrawerHeader({children}: PropsWithChildren) {
    return <Placard className="Drawer-Header">{children}</Placard>;
}

export function DrawerList({
    children,
    tall,
}: PropsWithChildren<{tall?: boolean}>) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames("Drawer-List", `Drawer-List-${appearance}`, {
                "Drawer-List-Tall": tall,
            })}>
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

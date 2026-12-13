import {type PropsWithChildren} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import "@/controls/ImageWell.css";

/**
 * A framed surface for an image or icon. Usually non-interactive, but it could
 * become a drop target.
 */
export function ImageWell({
    className,
    children,
}: PropsWithChildren<{className?: string}>) {
    const appearance = useAppearance();
    return (
        <span
            className={classNames(
                "ImageWell",
                `ImageWell-${appearance}`,
                className
            )}>
            {children}
        </span>
    );
}

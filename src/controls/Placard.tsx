import {type HTMLAttributes} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import "@/controls/Placard.css";

/** A themed surface for status information and window headers. */
export function Placard({
    className,
    children,
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames(
                "Placard",
                `Placard-${appearance}`,
                className
            )}
            {...props}>
            {children}
        </div>
    );
}

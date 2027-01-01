import {forwardRef, type HTMLAttributes} from "react";
import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import "@/controls/Input.css";

/** A recessed content area. Use flush for rows that extend to the frame. */
export const Inset = forwardRef<
    HTMLDivElement,
    HTMLAttributes<HTMLDivElement> & {flush?: boolean}
>(function Inset({className, flush, ...props}, ref) {
    const appearance = useAppearance();
    return (
        <div
            className={classNames(
                "Input",
                `Input-${appearance}`,
                "Inset",
                {"Inset-Flush": flush},
                className
            )}
            ref={ref}
            {...props}
        />
    );
});

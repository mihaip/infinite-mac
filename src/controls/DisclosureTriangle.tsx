import {type DetailsHTMLAttributes, type ReactNode} from "react";
import classNames from "classnames";
import {useAppearance, useAppearanceVariant} from "@/controls/Appearance";
import "@/controls/DisclosureTriangle.css";

export function DisclosureTriangle({
    summary,
    children,
    className,
    ...detailsProps
}: {summary: ReactNode} & DetailsHTMLAttributes<HTMLDetailsElement>) {
    const appearance = useAppearance();
    const variant = useAppearanceVariant();
    return (
        <details
            className={classNames(
                "DisclosureTriangle",
                `DisclosureTriangle-${appearance}`,
                {"DisclosureTriangle-System7": variant === "System7"},
                className
            )}
            {...detailsProps}>
            <summary className="DisclosureTriangle-Summary">{summary}</summary>
            {children}
        </details>
    );
}

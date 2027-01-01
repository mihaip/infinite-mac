import {type HTMLAttributes} from "react";
import classNames from "classnames";

/** A click target with Enter/Space activation when the element itself has focus. */
export function Clickable({
    tagName: Tag = "span",
    className,
    onClick,
    onKeyDown,
    tabIndex = onClick ? 0 : undefined,
    ...props
}: HTMLAttributes<HTMLElement> & {tagName?: keyof HTMLElementTagNameMap}) {
    return (
        <Tag
            className={classNames("Clickable", className)}
            tabIndex={tabIndex}
            onClick={onClick}
            onKeyDown={event => {
                onKeyDown?.(event);
                if (
                    onClick &&
                    !event.defaultPrevented &&
                    event.target === event.currentTarget &&
                    (event.key === "Enter" || event.key === " ")
                ) {
                    event.preventDefault();
                    // Dispatch a click so both input methods use the same event type.
                    event.currentTarget.click();
                }
            }}
            {...props}
        />
    );
}

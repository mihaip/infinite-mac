import {type ReactNode} from "react";
import {Clickable} from "@/controls/Clickable";
import {
    useResourceNavigation,
    type ResourceReference,
} from "@/app/resources/useResourceNavigation";
import "@/app/resources/ResourceLink.css";

export function ResourceLink({
    reference,
    children,
}: {
    reference: ResourceReference;
    children: ReactNode;
}) {
    const {canOpenResource, openResource} = useResourceNavigation(reference);
    if (!canOpenResource()) {
        return <>{children}</>;
    }

    return (
        <Clickable
            className="ResourceLink"
            onClick={event => {
                event.preventDefault();
                event.stopPropagation();
                openResource();
            }}>
            {children}
        </Clickable>
    );
}

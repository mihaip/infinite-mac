import {type ReactNode} from "react";
import {Clickable} from "@/controls/Clickable";
import {
    useRelatedResource,
    useResourcesContext,
} from "@/app/resources/useResourcesContext";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceReference} from "@/emulator/common/toolbox/resources/fields";
import "@/app/resources/ResourceLink.css";

export function ResourceLink({
    origin,
    reference,
    children,
}: {
    origin: ResourceLoadEvent;
    reference: ResourceReference;
    children: ReactNode;
}) {
    const {openResource} = useResourcesContext();
    const resource = useRelatedResource(
        origin,
        reference.type,
        reference.resourceId
    );
    if (!resource) {
        return <>{children}</>;
    }

    return (
        <Clickable
            className="ResourceLink"
            onClick={event => {
                event.preventDefault();
                event.stopPropagation();
                openResource(resource);
            }}>
            {children}
        </Clickable>
    );
}

import {type ReactNode} from "react";
import {Clickable} from "@/controls/Clickable";
import {
    useRelatedResource,
    useResourcesContext,
} from "@/app/resources/useResourcesContext";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceSources} from "@/emulator/ui/resource-events";
import "@/app/resources/ResourceLink.css";

export function ResourceLink(props: ResolvedLinkProps | RelatedLinkProps) {
    return props.resource ? (
        <ResolvedResourceLink {...props} />
    ) : (
        <RelatedResourceLink {...props} />
    );
}

type RelatedLinkProps = {
    resource?: never;
    origin: ResourceSources;
    reference: {type: string | readonly string[]; resourceId: number};
    children: ReactNode;
};

function RelatedResourceLink({origin, reference, children}: RelatedLinkProps) {
    const {type, resourceId} = reference;
    const resource = useRelatedResource(origin, type, resourceId);
    if (!resource) {
        return <>{children}</>;
    }

    return (
        <ResolvedResourceLink resource={resource}>
            {children}
        </ResolvedResourceLink>
    );
}

type ResolvedLinkProps = {
    origin?: never;
    reference?: never;
    resource: ResourceLoadEvent;
    children: ReactNode;
};

function ResolvedResourceLink({resource, children}: ResolvedLinkProps) {
    const {openResource} = useResourcesContext();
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

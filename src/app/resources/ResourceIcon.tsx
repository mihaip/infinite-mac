import typeIconIndex from "@/Images/ResEdit/types.json";
import {RESOURCE_TYPE_DESCRIPTIONS} from "@/app/resources/type-descriptions";
import "@/app/resources/ResourceIcon.css";

export function ResourceIcon({
    type,
    title = RESOURCE_TYPE_DESCRIPTIONS[type],
}: {
    type: string;
    title?: string;
}) {
    const index =
        (typeIconIndex as {[type: string]: number})[type] ??
        typeIconIndex["????"];
    const x = -(index % SPRITE_COLUMNS) * ICON_SIZE;
    const y = -Math.floor(index / SPRITE_COLUMNS) * ICON_SIZE;
    return (
        <span
            className="ResourceIcon"
            role="img"
            aria-label={title}
            title={title}
            style={{backgroundPosition: `${x}px ${y}px`}}
        />
    );
}

const ICON_SIZE = 32;
const SPRITE_COLUMNS = 16;

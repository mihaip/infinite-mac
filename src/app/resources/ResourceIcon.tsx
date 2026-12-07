import typeIconIndex from "@/Images/ResEdit/types.json";
import "@/app/resources/ResourceIcon.css";

export function ResourceIcon({
    type,
    title = `${type} resource`,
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

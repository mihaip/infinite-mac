import typeIconIndex from "@/Images/ResEdit/types.json";
import componentIcon from "@/Images/ResourceIcons/Component.png";
import {RESOURCE_TYPE_DESCRIPTIONS} from "@/app/resources/type-descriptions";
import "@/app/resources/ResourceIcon.css";

export function ResourceIcon({
    type,
    title = RESOURCE_TYPE_DESCRIPTIONS[type],
}: {
    type: string;
    title?: string;
}) {
    const image = ICON_OVERRIDES[type];
    const spriteType = ICON_ALIASES[type] ?? type;
    const index =
        (typeIconIndex as {[type: string]: number})[spriteType] ??
        typeIconIndex["????"];
    const x = -(index % SPRITE_COLUMNS) * ICON_SIZE;
    const y = -Math.floor(index / SPRITE_COLUMNS) * ICON_SIZE;
    return (
        <span
            className="ResourceIcon"
            role="img"
            aria-label={title}
            title={title}
            style={{
                backgroundImage: image ? `url(${image})` : undefined,
                backgroundPosition: image ? "0 0" : `${x}px ${y}px`,
            }}
        />
    );
}

const ICON_OVERRIDES: Record<string, string> = {
    thng: componentIcon,
    thga: componentIcon,
};
const ICON_ALIASES: Record<string, string> = {
    strn: "STR ",
    stri: "STR ",
};

const ICON_SIZE = 32;
const SPRITE_COLUMNS = 16;

import classNames from "classnames";
import {useAppearance} from "@/controls/Appearance";
import "@/controls/ByteOffset.css";

export function ByteOffset({offset}: {offset: number}) {
    const appearance = useAppearance();
    return (
        <span className={classNames("ByteOffset", `ByteOffset-${appearance}`)}>
            {offset.toString(16).toUpperCase().padStart(6, "0")}
        </span>
    );
}

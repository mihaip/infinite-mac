import {createContext, useContext} from "react";

export function useResourceByteSelection(): SelectBytes {
    const selectBytes = useContext(ResourceByteSelection);
    if (!selectBytes) {
        throw new Error(
            "useResourceByteSelection must be used within a ResourceByteSelectionProvider"
        );
    }
    return selectBytes;
}

type SelectBytes = (offset: number, length: number) => void;

// Cached previews and structure fields should select bytes in the HexView
// of the detail view currently displaying the resource.
const ResourceByteSelection = createContext<SelectBytes | undefined>(undefined);

export const ResourceByteSelectionProvider = ResourceByteSelection.Provider;

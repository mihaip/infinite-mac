import {createContext, useContext} from "react";

export function useToast(): ShowToast {
    const showToast = useContext(ToastContext);
    if (!showToast) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return showToast;
}

type ShowToast = (message: string, timeout?: number) => void;
const ToastContext = createContext<ShowToast | undefined>(undefined);
export const ToastProvider = ToastContext.Provider;

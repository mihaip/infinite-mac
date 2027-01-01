import {createContext, type PropsWithChildren, useContext} from "react";
import classNames from "classnames";
import "@/controls/Appearance.css";

export type Appearance = "Classic" | "Platinum" | "Aqua" | "NeXT" | "BeOS";

export type AppearanceVariant = "System7";

const AppearanceContext = createContext<Appearance>("Classic");

const AppearanceVariantContext = createContext<AppearanceVariant | undefined>(
    undefined
);

export function AppearanceProvider({
    appearance,
    variant,
    children,
}: PropsWithChildren<{
    appearance: Appearance;
    variant?: AppearanceVariant;
}>) {
    return (
        <AppearanceContext.Provider value={appearance}>
            <AppearanceVariantContext.Provider value={variant}>
                {children}
            </AppearanceVariantContext.Provider>
        </AppearanceContext.Provider>
    );
}

export function useAppearance(): Appearance {
    return useContext(AppearanceContext);
}

export function useAppearanceVariant(): AppearanceVariant | undefined {
    return useContext(AppearanceVariantContext);
}

/** Apply these classes at a view's root so descendants inherit its theme. */
export function appearanceClassNames(
    appearance: Appearance,
    variant: AppearanceVariant | undefined
): string {
    return classNames(
        `Appearance-${appearance}`,
        variant && `Appearance-${variant}`
    );
}

export function appearanceSystemFont(appearance: Appearance) {
    return `AppearanceSystemFont-${appearance}`;
}

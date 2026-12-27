interface Window {
    executionMode?: string;
    searchSelection?: "tile" | "macro" | "filter" | "overlay";
}

declare global {
    interface Window {
        setBackgroundThemeColors?: (palette: {
            primary: string;
            secondary: string;
            tertiary: string;
        } | null) => void;
        backgroundThemePalette?: {
            primary: string;
            secondary: string;
            tertiary: string;
        } | null;
    }
}

export {};
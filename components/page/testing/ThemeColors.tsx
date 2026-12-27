"use client";

import { useMemo, useSyncExternalStore } from "react";
import * as MCU from "@material/material-color-utilities";
import {
    type BackgroundThemePalette,
    createThemeScheme,
    getThemeColorArgb,
    getThemeContrastLevel,
    THEME_COLOR_TOKENS,
    useTheme,
} from "@/components/themescript";

const subscribeToBackgroundPalette = (onChange: () => void) => {
    window.addEventListener("background-theme-palette-change", onChange);
    return () => window.removeEventListener("background-theme-palette-change", onChange);
};

const getBackgroundPalette = (): BackgroundThemePalette | null =>
    window.backgroundThemePalette ?? null;

const tones = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100];

const paletteRows = [
    { label: "Primary", key: "primaryPalette" },
    { label: "Secondary", key: "secondaryPalette" },
    { label: "Tertiary", key: "tertiaryPalette" },
    { label: "Error", key: "errorPalette" },
    { label: "Neutral", key: "neutralPalette" },
    { label: "Neutral Variant", key: "neutralVariantPalette" },
] as const;

const roleGroups = [
    {
        label: "Primary",
        tokens: [
            "primary", "on-primary", "primary-container", "on-primary-container",
            "primary-fixed", "primary-fixed-dim", "on-primary-fixed", "on-primary-fixed-variant",
        ],
    },
    {
        label: "Secondary",
        tokens: [
            "secondary", "on-secondary", "secondary-container", "on-secondary-container",
            "secondary-fixed", "secondary-fixed-dim", "on-secondary-fixed", "on-secondary-fixed-variant",
        ],
    },
    {
        label: "Tertiary",
        tokens: [
            "tertiary", "on-tertiary", "tertiary-container", "on-tertiary-container",
            "tertiary-fixed", "tertiary-fixed-dim", "on-tertiary-fixed", "on-tertiary-fixed-variant",
        ],
    },
    {
        label: "Error",
        tokens: ["error", "on-error", "error-container", "on-error-container"],
    },
    {
        label: "Surface",
        tokens: [
            "surface-dim", "surface", "surface-bright", "inverse-surface",
            "surface-container-lowest", "surface-container-low", "surface-container",
            "surface-container-high", "surface-container-highest", "on-surface",
            "on-surface-variant", "inverse-on-surface", "surface-variant",
        ],
    },
    {
        label: "Other",
        tokens: [
            "background", "on-background", "inverse-primary", "outline",
            "outline-variant", "shadow", "scrim",
        ],
    },
] as const;

const titleCase = (value: string) =>
    value.replace(/(^|-)([a-z])/g, (_, separator: string, letter: string) =>
        `${separator ? " " : ""}${letter.toUpperCase()}`
    );

function ThemeColorSwatch({ token, color }: { token: string; color: string }) {
    const textColor = MCU.Hct.fromInt(MCU.argbFromHex(color)).tone >= 60
        ? "#000000"
        : "#ffffff";

    return (
        <div
            className="theme-color-swatch"
            style={{ backgroundColor: color, color: textColor }}
            title={`${token}: ${color}`}
        >
            <span>{titleCase(token)}</span>
            <code>{color}</code>
        </div>
    );
}

export default function ThemeColors() {
    const { theme } = useTheme();
    const backgroundPalette = useSyncExternalStore(
        subscribeToBackgroundPalette,
        getBackgroundPalette,
        () => null,
    );
    const contrastLevel = getThemeContrastLevel(theme.contrast, theme.scheme);
    const previews = useMemo(() => {
        const createPreview = (isDark: boolean) => {
            const { dynamicScheme } = createThemeScheme(
                theme.color,
                isDark,
                contrastLevel,
                backgroundPalette,
            );
            const colors = Object.fromEntries(
                THEME_COLOR_TOKENS.flatMap((token) => {
                    const argb = getThemeColorArgb(token, dynamicScheme, theme.brightness);
                    return argb === null ? [] : [[token, MCU.hexFromArgb(argb)]];
                }),
            );
            return { dynamicScheme, colors };
        };

        return {
            light: createPreview(false),
            dark: createPreview(true),
        };
    }, [theme.color, theme.brightness, contrastLevel, backgroundPalette]);

    const paletteScheme = previews.light.dynamicScheme;

    return (
        <div className="row-group grid! justify-stretch!" aria-labelledby="theme-colors-title">
            <header className="theme-colors-header">
                <div>
                    <h2 id="theme-colors-title">Theme colors</h2>
                    <p>
                        {backgroundPalette
                            ? "Using the palette extracted from the selected background image."
                            : "Generated from the current theme color and contrast settings."}
                    </p>
                </div>
                <span className="value-label primary-container">{backgroundPalette?.primary ?? theme.color}</span>
            </header>

            <div className="theme-palette-section">
                <h3>Tonal palettes</h3>
                <div className="theme-palette-list">
                    {paletteRows.map(({ label, key }) => {
                        const palette = paletteScheme[key];
                        return (
                            <div className="theme-palette-row" key={key}>
                                <span className="theme-palette-label">{label}</span>
                                <div className="theme-tone-strip">
                                    {tones.map((tone) => {
                                        const color = MCU.hexFromArgb(palette.tone(tone));
                                        return (
                                            <div
                                                className="theme-tone-swatch"
                                                key={tone}
                                                style={{
                                                    backgroundColor: color,
                                                    color: tone >= 60 ? "#000000" : "#ffffff",
                                                }}
                                                title={`${label} ${tone}: ${color}`}
                                            >
                                                {tone}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="theme-scheme-grid">
                {(["light", "dark"] as const).map((mode) => (
                    <section className="theme-scheme" key={mode} aria-label={`${titleCase(mode)} theme`}>
                        <h3>{titleCase(mode)} theme</h3>
                        <div className="theme-role-groups">
                            {roleGroups.map((group) => (
                                <div className="theme-role-group" key={group.label}>
                                    <h4>{group.label}</h4>
                                    <div className="theme-role-swatches">
                                        {group.tokens.map((token) => (
                                            <ThemeColorSwatch
                                                key={token}
                                                token={token}
                                                color={previews[mode].colors[token as keyof typeof previews.light.colors]}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

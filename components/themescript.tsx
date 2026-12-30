'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import * as MCU from '@material/material-color-utilities';

export interface ThemeState {
    color: string;
    scheme: 'light' | 'dark' | 'system';
    contrast: 'normal' | 'mc' | 'hc' | 'system';
    brightness: number ,
}

export type BackgroundThemePalette = {
    primary: string;
    secondary: string;
    tertiary: string;
};

export const DEFAULT_THEME: ThemeState = {
    color: '#3024db',
    scheme: 'system',
    contrast: 'system',
    brightness: 0,
};

export type SyntaxHighlightKey =
    | 'syntaxName'
    | 'syntaxValue'
    | 'syntaxEscaped'
    | 'syntaxVariable'
    | 'syntaxBracketLayer0'
    | 'syntaxBracketLayer1'
    | 'syntaxBracketLayer2'

    | 'renderFlagName'
    | 'renderFlagValue'
    | 'renderVariantName'
    | 'renderVariantValue'

    | 'typeArgumentname'
    | 'typeIdentifier'
    | 'typeFunction'
    | 'typeString'
    | 'typeNumber'
    
    | 'babalangControl'
    | 'babalangMethod'
    | 'babalangBincon'
    | 'babalangUnacon'
    | 'babalangNot'
    | 'babalangAnd'
    | 'babalangVariables';

export type SyntaxHighlightState = Record<SyntaxHighlightKey, string>;

export const DEFAULT_SYNTAX_HIGHLIGHT: SyntaxHighlightState = {
    syntaxName: '#72a5e7',
    syntaxValue: '#ffcb22',
    syntaxEscaped: '#ff8147',
    syntaxVariable: '#1ccad7',
    syntaxBracketLayer0: '#f1c43e',
    syntaxBracketLayer1: '#c85acc',
    syntaxBracketLayer2: '#5f94f5',

    renderFlagName: '#ecea8b',
    renderFlagValue: '#79f86d',
    renderVariantName: '#be6ed4',
    renderVariantValue: '#ee5552',

    typeArgumentname: '#3a7bf5',
    typeIdentifier: '#0fa7a4',
    typeFunction: '#fcff36',
    typeString: '#ffb325',
    typeNumber: '#5aff44',
    
    babalangControl: '',
    babalangMethod: '',
    babalangBincon: '',
    babalangUnacon: '',
    babalangNot: '',
    babalangAnd: '#aaaaaa',
    babalangVariables: '',
};

export type SyntaxBlendState = Record<SyntaxHighlightKey, boolean>;

export const DEFAULT_SYNTAX_BLEND: SyntaxBlendState = {
    syntaxName: true,
    syntaxValue: true,
    syntaxEscaped: true,
    syntaxVariable: true,
    syntaxBracketLayer0: false,
    syntaxBracketLayer1: false,
    syntaxBracketLayer2: false,

    renderFlagName: true,
    renderFlagValue: true,
    renderVariantName: true,
    renderVariantValue: true,

    typeArgumentname: true,
    typeIdentifier: true,
    typeFunction: true,
    typeString: true,
    typeNumber: true,
    
    babalangControl: true,
    babalangMethod: true,
    babalangBincon: true,
    babalangUnacon: true,
    babalangNot: true,
    babalangAnd: false,
    babalangVariables: true,
};

export type SyntaxRealState = Record<SyntaxHighlightKey, boolean>;

export const DEFAULT_SYNTAX_REAL = Object.fromEntries(
    Object.keys(DEFAULT_SYNTAX_HIGHLIGHT).map((k) => [k, false]),
) as SyntaxRealState;

const ThemeContext = createContext<{
    theme: ThemeState;
    updateTheme: (updates: Partial<ThemeState>) => void;
    resetDefault: () => void;
} | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState<ThemeState>(DEFAULT_THEME);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        try {
            const savedThemeRaw = localStorage.getItem("theme");
            if (savedThemeRaw) {
                const parsed = JSON.parse(savedThemeRaw);
                setTheme({
                    color: parsed?.color ?? DEFAULT_THEME.color,
                    scheme: parsed?.scheme ?? DEFAULT_THEME.scheme,
                    contrast: parsed?.contrast ?? DEFAULT_THEME.contrast,
                    brightness: parsed?.brightness ?? DEFAULT_THEME.brightness,
                });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoaded(true);
        }
    }, []);

    const updateTheme = (updates: Partial<ThemeState>) => {
        setTheme((prev) => {
            const updated = { ...prev, ...updates };
            localStorage.setItem("theme", JSON.stringify(updated));
            return updated;
        });
    };

    const resetDefault = () => updateTheme(DEFAULT_THEME);

    useEffect(() => {
        if (!loaded) return;
        const applyTheme = (window as any).setTheme;
        if (typeof applyTheme !== "function") return;

        const triggerThemeUpdate = () => applyTheme(
            theme.color,
            theme.scheme,
            theme.contrast,
            theme.brightness
        );

        triggerThemeUpdate();

        if (theme.scheme === 'system') {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            mediaQuery.addEventListener('change', triggerThemeUpdate);
            return () => mediaQuery.removeEventListener('change', triggerThemeUpdate);
        }
    }, [theme, loaded]);

    return <ThemeContext.Provider value={{ theme, updateTheme, resetDefault }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) throw new Error("useTheme must be used within a ThemeProvider");
    return context;
};

const customThemeColors: Record<string, string> = {
    success: '#84cc7b',
    syntaxName: DEFAULT_SYNTAX_HIGHLIGHT.syntaxName,
    syntaxValue: DEFAULT_SYNTAX_HIGHLIGHT.syntaxValue,
    syntaxEscaped: DEFAULT_SYNTAX_HIGHLIGHT.syntaxEscaped,
    syntaxVariable: DEFAULT_SYNTAX_HIGHLIGHT.syntaxVariable,
    syntaxBracketLayer0: DEFAULT_SYNTAX_HIGHLIGHT.syntaxBracketLayer0,
    syntaxBracketLayer1: DEFAULT_SYNTAX_HIGHLIGHT.syntaxBracketLayer1,
    syntaxBracketLayer2: DEFAULT_SYNTAX_HIGHLIGHT.syntaxBracketLayer2,

    renderFlagName: DEFAULT_SYNTAX_HIGHLIGHT.renderFlagName,
    renderFlagValue: DEFAULT_SYNTAX_HIGHLIGHT.renderFlagValue,
    renderVariantName: DEFAULT_SYNTAX_HIGHLIGHT.renderVariantName,
    renderVariantValue: DEFAULT_SYNTAX_HIGHLIGHT.renderVariantValue,

    typeArgumentname: DEFAULT_SYNTAX_HIGHLIGHT.typeArgumentname,
    typeIdentifier: DEFAULT_SYNTAX_HIGHLIGHT.typeIdentifier,
    typeFunction: DEFAULT_SYNTAX_HIGHLIGHT.typeFunction,
    typeString: DEFAULT_SYNTAX_HIGHLIGHT.typeString,
    typeNumber: DEFAULT_SYNTAX_HIGHLIGHT.typeNumber,
    
    babalangControl: DEFAULT_SYNTAX_HIGHLIGHT.renderVariantName,
    babalangMethod: DEFAULT_SYNTAX_HIGHLIGHT.renderFlagName,
    babalangBincon: DEFAULT_SYNTAX_HIGHLIGHT.renderVariantValue,
    babalangUnacon: DEFAULT_SYNTAX_HIGHLIGHT.renderFlagValue,
    babalangNot: DEFAULT_SYNTAX_HIGHLIGHT.syntaxEscaped,
    babalangAnd: DEFAULT_SYNTAX_HIGHLIGHT.babalangAnd,
    babalangVariables: DEFAULT_SYNTAX_HIGHLIGHT.syntaxVariable,
};

function isValidHex(hex: string): boolean {
    return /^#?([0-9A-F]{3}|[0-9A-F]{6}|[0-9A-F]{8})$/i.test(hex);
}

export function getThemeContrastLevel(
    contrast: ThemeState["contrast"],
    scheme: ThemeState["scheme"],
): number {
    let resolvedContrast = contrast;
    if (
        scheme === "system" &&
        contrast === "normal" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-contrast: more)").matches
    ) {
        resolvedContrast = "hc";
    }

    if (resolvedContrast === "mc") return 0.5;
    if (resolvedContrast === "hc") return 1;
    return 0;
}

export function createThemeScheme(
    sourceColor: string,
    isDark: boolean,
    contrastLevel: number,
    backgroundPalette?: BackgroundThemePalette | null,
): { dynamicScheme: MCU.DynamicScheme; sourceArgb: number } {
    const palette = backgroundPalette &&
        [backgroundPalette.primary, backgroundPalette.secondary, backgroundPalette.tertiary]
            .every(isValidHex)
        ? backgroundPalette
        : null;

    const palettePrimary = palette?.primary;
    const validColor = palettePrimary && isValidHex(palettePrimary)
        ? palettePrimary
        : isValidHex(sourceColor) ? sourceColor : DEFAULT_THEME.color;

    const enhanceImageColor = (argb: number) => {
        const color = MCU.Hct.fromInt(argb);
        return MCU.Hct.from(
            color.hue,
            color.chroma * 1.2,
            color.tone,
        ).toInt();
    };
    let sourceArgb: number;
    try {
        const argb = MCU.argbFromHex(validColor.startsWith("#") ? validColor : `#${validColor}`);
        sourceArgb = palette ? enhanceImageColor(argb) : argb;
    } catch {
        sourceArgb = MCU.argbFromHex(DEFAULT_THEME.color);
    }

    const hct = MCU.Hct.fromInt(sourceArgb);
    const paletteColorArgb = (color: string) => enhanceImageColor(
        MCU.argbFromHex(color.startsWith("#") ? color : `#${color}`)
    );
    const dynamicScheme = new MCU.DynamicScheme({
        sourceColorHct: hct,
        variant: MCU.Variant.VIBRANT,
        isDark,
        contrastLevel,
        primaryPalette: palette
            ? MCU.TonalPalette.fromInt(sourceArgb)
            : MCU.TonalPalette.fromHueAndChroma(hct.hue, hct.chroma * 0.8),
        secondaryPalette: palette
            ? MCU.TonalPalette.fromInt(paletteColorArgb(palette.secondary))
            : MCU.TonalPalette.fromHueAndChroma(hct.hue + 20, hct.chroma * 0.4),
        tertiaryPalette: palette
            ? MCU.TonalPalette.fromInt(paletteColorArgb(palette.tertiary))
            : MCU.TonalPalette.fromHueAndChroma(hct.hue + 60, hct.chroma * 0.6),
        neutralPalette: MCU.TonalPalette.fromHueAndChroma(
            hct.hue,
            Math.min(hct.chroma / 6, 16),
        ),
        neutralVariantPalette: MCU.TonalPalette.fromHueAndChroma(
            hct.hue,
            Math.min(hct.chroma / 3, 32),
        ),
    });

    return { dynamicScheme, sourceArgb };
}

export const THEME_COLOR_TOKENS = [
    "primary",
    "on-primary",
    "primary-container",
    "on-primary-container",
    "primary-fixed",
    "on-primary-fixed",
    "primary-fixed-dim",
    "on-primary-fixed-variant",
    "secondary",
    "on-secondary",
    "secondary-container",
    "on-secondary-container",
    "secondary-fixed",
    "on-secondary-fixed",
    "secondary-fixed-dim",
    "on-secondary-fixed-variant",
    "tertiary",
    "on-tertiary",
    "tertiary-container",
    "on-tertiary-container",
    "tertiary-fixed",
    "on-tertiary-fixed",
    "tertiary-fixed-dim",
    "on-tertiary-fixed-variant",
    "error",
    "on-error",
    "error-container",
    "on-error-container",
    "background",
    "on-background",
    "surface",
    "on-surface",
    "surface-variant",
    "on-surface-variant",
    "surface-dim",
    "surface-bright",
    "outline",
    "outline-variant",
    "shadow",
    "scrim",
    "inverse-surface",
    "inverse-on-surface",
    "inverse-primary",
    "surface-container-lowest",
    "surface-container-low",
    "surface-container",
    "surface-container-high",
    "surface-container-highest",
] as const;

export function getThemeColorArgb(
    token: string,
    dynamicScheme: MCU.DynamicScheme,
    brightnessDelta = 0,
): number | null {
    const camelToken = token.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    const dynamicColor = MCU.MaterialDynamicColors[
        camelToken as keyof typeof MCU.MaterialDynamicColors
    ];
    if (
        typeof dynamicColor !== "object" ||
        dynamicColor === null ||
        !("getArgb" in dynamicColor) ||
        typeof dynamicColor.getArgb !== "function"
    ) {
        return null;
    }

    let argb = dynamicColor.getArgb(dynamicScheme);
    if (brightnessDelta !== 0) {
        const tokenHct = MCU.Hct.fromInt(argb);
        tokenHct.tone = Math.max(0, Math.min(100, tokenHct.tone + brightnessDelta));
        argb = tokenHct.toInt();
    }
    return argb;
}

export function applySyntaxHighlightColors(
    colors: Partial<SyntaxHighlightState>,
    blend?: Partial<SyntaxBlendState>,
    real?: Partial<SyntaxRealState>,
) {
    if (typeof window === 'undefined') return;

    const apply = (window as any).setSyntaxHighlightColors;
    if (typeof apply === 'function') apply(colors, blend, real);
}

export default function ThemeScript() {
    useEffect(() => {
        const toKebab = (str: string) =>
            str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

        const rgbStr = (argb: number) =>
            `${MCU.redFromArgb(argb)}, ${MCU.greenFromArgb(argb)}, ${MCU.blueFromArgb(argb)}`;

        function setTheme(
            sourceColor: string,
            scheme: ThemeState["scheme"] = 'light',
            contrast: ThemeState["contrast"] = 'normal',
            brightness = 0,
            backgroundPalette?: BackgroundThemePalette | null,
        ) {
            document.documentElement.setAttribute('data-theme-variant', scheme);
            const target = document.documentElement;

            let isDark = false;
            if (scheme === 'system') {
                isDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
            } else {
                isDark = scheme === 'dark';
            }
            const contrastLevel = getThemeContrastLevel(contrast, scheme);

            // Positive = brighter, negative = darker. Clamped per-token below.
            const brightnessDelta = brightness;

            const { dynamicScheme, sourceArgb } = createThemeScheme(
                sourceColor,
                isDark,
                contrastLevel,
                backgroundPalette,
            );

            THEME_COLOR_TOKENS.forEach((token) => {
                const argb = getThemeColorArgb(token, dynamicScheme, brightnessDelta);
                if (argb === null) return;
                target.style.setProperty(
                    `--md-color-${token}`,
                    rgbStr(argb)
                );
            });
            
            // custom color harmonization
            // Custom color processing with per-color blending option
            let savedSyntax: Partial<SyntaxHighlightState> = {};
            try {
                savedSyntax = JSON.parse(localStorage.getItem('syntaxHighlight') || '{}');
            } catch {
                savedSyntax = {};
            }

            let savedBlend: Partial<SyntaxBlendState> = {};
            try {
                savedBlend = JSON.parse(localStorage.getItem('syntaxBlend') || '{}');
            } catch {
                savedBlend = {};
            }

            let savedReal: Partial<SyntaxRealState> = {};
            try {
                savedReal = JSON.parse(localStorage.getItem('syntaxReal') || '{}');
            } catch {
                savedReal = {};
            }

            Object.entries(customThemeColors).forEach(([name, configuredColor]) => {
                const savedColor = savedSyntax[name as SyntaxHighlightKey];
                const hex = savedColor && isValidHex(savedColor) ? savedColor : configuredColor;

                const real = savedReal[name as SyntaxHighlightKey] === true;

                const savedBlendValue = savedBlend[name as SyntaxHighlightKey];
                const blendPref =
                    typeof savedBlendValue === 'boolean'
                        ? savedBlendValue
                        : DEFAULT_SYNTAX_BLEND[name as SyntaxHighlightKey] ?? true;
                const blend = !real && blendPref; // Real overrides Blend

                const designArgb = MCU.argbFromHex(hex);
                const targetArgb = blend
                    ? MCU.Blend.harmonize(designArgb, sourceArgb)
                    : designArgb;

                const customGroup = MCU.customColor(sourceArgb, {
                    value: targetArgb,
                    name,
                    blend,
                });
                const themeGroup = isDark ? customGroup.dark : customGroup.light;

                // Real: bypass customColor's tone mapping and use the picked color as-is
                const mainArgb = real ? designArgb : themeGroup.color;
                // Real: pick a readable "on" color for the raw color instead of the re-toned one
                const onArgb = real
                    ? (MCU.Hct.fromInt(designArgb).tone >= 60 ? 0xff000000 : 0xffffffff)
                    : themeGroup.onColor;

                const kebabName = toKebab(name);
                target.style.setProperty(`--md-color-${kebabName}`, rgbStr(mainArgb));
                target.style.setProperty(`--md-color-on-${kebabName}`, rgbStr(onArgb));
                target.style.setProperty(`--md-color-${kebabName}-container`, rgbStr(themeGroup.colorContainer));
                target.style.setProperty(`--md-color-on-${kebabName}-container`, rgbStr(themeGroup.onColorContainer));
            });

        }

        let savedTheme: Partial<ThemeState> = {};
        try {
            savedTheme = JSON.parse(localStorage.getItem("theme") || "{}");
        } catch {
            savedTheme = {};
        }

        const initialColor = savedTheme.color && isValidHex(savedTheme.color) 
            ? savedTheme.color 
            : DEFAULT_THEME.color;

        (window as any).setTheme = setTheme;
        window.setBackgroundThemeColors = (
            palette: BackgroundThemePalette | null,
        ) => {
            window.backgroundThemePalette = palette;
            let currentTheme: Partial<ThemeState> = {};
            try {
                currentTheme = JSON.parse(localStorage.getItem('theme') || '{}');
            } catch {
                currentTheme = {};
            }

            setTheme(
                currentTheme.color || DEFAULT_THEME.color,
                currentTheme.scheme || DEFAULT_THEME.scheme,
                currentTheme.contrast || DEFAULT_THEME.contrast,
                currentTheme.brightness ?? DEFAULT_THEME.brightness,
                palette,
            );
            window.dispatchEvent(new Event("background-theme-palette-change"));
        };
        (window as any).setSyntaxHighlightColors = (
            colors: Partial<SyntaxHighlightState>,
            blend?: Partial<SyntaxBlendState>,
            real?: Partial<SyntaxRealState>,
        ) => {
            localStorage.setItem('syntaxHighlight', JSON.stringify(colors));
            if (blend) localStorage.setItem('syntaxBlend', JSON.stringify(blend));
            if (real) localStorage.setItem('syntaxReal', JSON.stringify(real));

            let currentTheme: Partial<ThemeState> = {};
            try {
                currentTheme = JSON.parse(localStorage.getItem('theme') || '{}');
            } catch {
                currentTheme = {};
            }

            setTheme(
                currentTheme.color || DEFAULT_THEME.color,
                currentTheme.scheme || DEFAULT_THEME.scheme,
                currentTheme.contrast || DEFAULT_THEME.contrast,
                currentTheme.brightness ?? DEFAULT_THEME.brightness,
            );
        };
        setTheme(
            initialColor,
            savedTheme.scheme || DEFAULT_THEME.scheme,
            savedTheme.contrast || DEFAULT_THEME.contrast,
            savedTheme.brightness ?? DEFAULT_THEME.brightness,
        );
    }, []);

    return null;
}
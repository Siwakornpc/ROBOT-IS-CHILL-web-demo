"use client";

import { useState, useEffect, useRef, type ChangeEvent } from "react";
import { updateMacroStaticHighlight } from "@/components/highlight/macro-highlight-static.js";
import ColorPicker from "@/components/md3/ColorPicker";
import MenuSelect from "@/components/md3/MenuSelect";
import Slider from "@/components/md3/slider";
import { Contributors } from "@/components/contributors";
import EditorScreen from "@/components/editor/EditorScreen"
import {
    DEFAULT_EDITOR_SETTINGS,
    updateEditorSettings,
    useEditorSettings,
    type WhitespaceIcon,
} from "@/components/editor/editorSettings";
import {
    applySyntaxHighlightColors,
    DEFAULT_SYNTAX_HIGHLIGHT,
    DEFAULT_SYNTAX_BLEND,
    DEFAULT_SYNTAX_REAL,
    DEFAULT_THEME,
} from "@/components/themescript";
import type {
    SyntaxHighlightKey,
    SyntaxHighlightState,
    SyntaxBlendState,
    SyntaxRealState,
    ThemeState,
} from "@/components/themescript";

import { DEFAULT_FONT_STATE, FONT_SANS_OPTIONS, FONT_CODE_OPTIONS } from "@/components/fontscript";
import type { FontState } from "@/components/fontscript";

import { THEME_PRESETS, resolvePreset } from "@/components/themepresets";
import type { ThemePreset } from "@/components/themepresets";
import MaterialShape from "@/components/md3/MaterialShape";
import { createSettingsOverrides, parseSettingsOverrides } from "./settingsTransfer";
import type { SettingsOverrides } from "./settingsTransfer";
import Link from "next/link";
import { buildUrlWithUrlState } from "@/components/url_state/searchUrlState";

type CollapsibleSectionId = string;

const SYNTAX_HIGHLIGHT_OPTIONS: { key: SyntaxHighlightKey; label: string }[] = [
    { key: "syntaxName", label: "Macro Name" },
    { key: "syntaxValue", label: "Macro Value" },
    { key: "syntaxEscaped", label: "Escaped Value" },
    { key: "syntaxVariable", label: "Macro Variable" },
    { key: "syntaxBracketLayer0", label: "Bracket Layer 1" },
    { key: "syntaxBracketLayer1", label: "Bracket Layer 2" },
    { key: "syntaxBracketLayer2", label: "Bracket Layer 3" },
    { key: "renderFlagName", label: "Render Flag Name" },
    { key: "renderFlagValue", label: "Render Flag Value" },
    { key: "renderVariantName", label: "Render Variant Name" },
    { key: "renderVariantValue", label: "Render Variant Value" },
];

const WHITESPACE_ICON_OPTIONS: { value: WhitespaceIcon; icon: string; label: string }[] = [
    { value: "space", icon: "space_bar", label: "Spaces" },
    { value: "tab", icon: "keyboard_tab", label: "Tabs" },
    { value: "line-break", icon: "subdirectory_arrow_left", label: "Line breaks" },
];

function getShapeRotation(shape: HTMLElement) {
    const transform = window.getComputedStyle(shape).transform;
    const matrix = transform === "none"
        ? new DOMMatrixReadOnly()
        : new DOMMatrixReadOnly(transform);
    return (Math.atan2(matrix.b, matrix.a) * 180 / Math.PI + 360) % 360;
}

function MacroCode({ children }: { children: string }) {
    const elementRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (elementRef.current) {
            updateMacroStaticHighlight(elementRef.current, children);
        }
    }, [children]);

    return <div ref={elementRef} className="search-details-detailbox macro max-w-[400px]" />;
}

export default function Body() {
    const editorSettings = useEditorSettings();
    const [theme, setTheme] = useState<ThemeState>(DEFAULT_THEME);
    const [loaded, setLoaded] = useState(false);
    const [font, setFontState] = useState<FontState>(DEFAULT_FONT_STATE);
    const [syntaxHighlight, setSyntaxHighlight] = useState<SyntaxHighlightState>(DEFAULT_SYNTAX_HIGHLIGHT);
    const [syntaxBlend, setSyntaxBlend] = useState<SyntaxBlendState>(DEFAULT_SYNTAX_BLEND);
    const [syntaxReal, setSyntaxReal] = useState<SyntaxRealState>(DEFAULT_SYNTAX_REAL);
    const [settingsFileError, setSettingsFileError] = useState<string | null>(null);
    const settingsFileInputRef = useRef<HTMLInputElement>(null);

    const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

    useEffect(() => {
        try {
            const savedThemeRaw = localStorage.getItem("theme");
            if (savedThemeRaw) {
                const parsed = JSON.parse(savedThemeRaw);
                setTheme({
                    color: parsed?.color ?? DEFAULT_THEME.color,
                    scheme: parsed?.scheme ?? DEFAULT_THEME.scheme,
                    contrast: parsed?.contrast ?? DEFAULT_THEME.contrast,
                    brightness: parsed?.brightness ?? DEFAULT_THEME.brightness
                });
            }

            const savedFontRaw = localStorage.getItem("font");
            if (savedFontRaw) {
                const parsed = JSON.parse(savedFontRaw);
                setFontState({
                    sans: parsed?.sans ?? DEFAULT_FONT_STATE.sans,
                    code: parsed?.code ?? DEFAULT_FONT_STATE.code,
                    sansSize: parsed?.sansSize ?? DEFAULT_FONT_STATE.sansSize,
                    codeSize: parsed?.codeSize ?? DEFAULT_FONT_STATE.codeSize,
                });
            }

            const savedSyntaxRaw = localStorage.getItem("syntaxHighlight");
            if (savedSyntaxRaw) {
                setSyntaxHighlight({
                    ...DEFAULT_SYNTAX_HIGHLIGHT,
                    ...JSON.parse(savedSyntaxRaw),
                });
            }

            const savedBlendRaw = localStorage.getItem("syntaxBlend");
            if (savedBlendRaw) {
                setSyntaxBlend({
                    ...DEFAULT_SYNTAX_BLEND,
                    ...JSON.parse(savedBlendRaw),
                });
            }

            const savedRealRaw = localStorage.getItem("syntaxReal");
            if (savedRealRaw) {
                setSyntaxReal({
                    ...DEFAULT_SYNTAX_REAL,
                    ...JSON.parse(savedRealRaw),
                });
            }
        } catch (e) {
            console.error("Failed to parse settings from localStorage", e);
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
    const handleDefaultTheme = () => updateTheme(DEFAULT_THEME);

    useEffect(() => {
        if (!loaded) return;

        const applyTheme = (window as any).setTheme;
        if (typeof applyTheme !== "function") return;

        const triggerThemeUpdate = (currentScheme: 'light' | 'dark' | 'system') => {
            applyTheme(
                theme.color,
                currentScheme,
                theme.contrast,
                theme.brightness,
            );
        };

        if (theme.scheme !== 'system') {
            triggerThemeUpdate(theme.scheme);
            return;
        }

        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        triggerThemeUpdate('system');

        const handleChange = () => triggerThemeUpdate('system');
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, [theme, loaded]);

    const updateFont = (updates: Partial<FontState>) => {
        setFontState((prev) => {
            const updated = { ...prev, ...updates };
            localStorage.setItem("font", JSON.stringify(updated));
            return updated;
        });
    };

    const handleDefaultFont = () => updateFont(DEFAULT_FONT_STATE);

    const updateSyntaxHighlight = (key: SyntaxHighlightKey, color: string) => {
        setSyntaxHighlight((prev) => {
            const updated = { ...prev, [key]: color };
            localStorage.setItem("syntaxHighlight", JSON.stringify(updated));
            return updated;
        });
    };

    const updateSyntaxBlend = (key: SyntaxHighlightKey, value: boolean) => {
        setSyntaxBlend((prev) => {
            const updated = { ...prev, [key]: value };
            localStorage.setItem("syntaxBlend", JSON.stringify(updated));
            return updated;
        });
    };

    const updateSyntaxReal = (key: SyntaxHighlightKey, value: boolean) => {
        setSyntaxReal((prev) => {
            const updated = { ...prev, [key]: value };
            localStorage.setItem("syntaxReal", JSON.stringify(updated));
            return updated;
        });
    };

    const handleDefaultSyntaxHighlight = () => {
        localStorage.setItem("syntaxHighlight", JSON.stringify(DEFAULT_SYNTAX_HIGHLIGHT));
        localStorage.setItem("syntaxBlend", JSON.stringify(DEFAULT_SYNTAX_BLEND));
        localStorage.setItem("syntaxReal", JSON.stringify(DEFAULT_SYNTAX_REAL));
        setSyntaxHighlight(DEFAULT_SYNTAX_HIGHLIGHT);
        setSyntaxBlend(DEFAULT_SYNTAX_BLEND);
        setSyntaxReal(DEFAULT_SYNTAX_REAL);
    };

    useEffect(() => {
        if (!loaded) return;
        applySyntaxHighlightColors(syntaxHighlight, syntaxBlend, syntaxReal);
    }, [syntaxHighlight, syntaxBlend, syntaxReal, loaded]);
    
    useEffect(() => {
        if (!loaded) return;
        const applyFont = (window as any).setFont;
        if (typeof applyFont !== "function") return;
        applyFont(font.sans, font.code, font.sansSize, font.codeSize);
    }, [font, loaded]);

    const [openCollapsibleSections, setOpenCollapsibleSections] = useState<CollapsibleSectionId[]>([]);

    const handleOnClickCollapsable = (id: CollapsibleSectionId) => {
        setOpenCollapsibleSections((openSections) =>
            openSections.includes(id)
                ? openSections.filter((openId) => openId !== id)
                : [...openSections, id]
        );
    };
    const isFontSizeOpen = openCollapsibleSections.includes("fontsize");
    const isCodeFontSizeOpen = openCollapsibleSections.includes("codesize");
    const isTabSizeOpen = openCollapsibleSections.includes("tabsize");
    const isSyntaxHighlightOpen = openCollapsibleSections.includes("syntax");

    const toggleWhitespaceIcon = (icon: WhitespaceIcon) => {
        const whitespaceIcons = editorSettings.whitespaceIcons.includes(icon)
            ? editorSettings.whitespaceIcons.filter((enabledIcon) => enabledIcon !== icon)
            : [...editorSettings.whitespaceIcons, icon];
        updateEditorSettings({ whitespaceIcons });
    };
    const isEditorSettingsDefault =
        editorSettings.showLineNumbers === DEFAULT_EDITOR_SETTINGS.showLineNumbers &&
        editorSettings.showWhitespace === DEFAULT_EDITOR_SETTINGS.showWhitespace &&
        WHITESPACE_ICON_OPTIONS.every(({ value }) =>
            editorSettings.whitespaceIcons.includes(value) === DEFAULT_EDITOR_SETTINGS.whitespaceIcons.includes(value)
        ) &&
        editorSettings.whitespaceOnlyWhenSelected === DEFAULT_EDITOR_SETTINGS.whitespaceOnlyWhenSelected &&
        editorSettings.showIndentGuides === DEFAULT_EDITOR_SETTINGS.showIndentGuides &&
        editorSettings.tabSize === DEFAULT_EDITOR_SETTINGS.tabSize;
    const handleDefaultEditorSettings = () => updateEditorSettings(DEFAULT_EDITOR_SETTINGS);

    const isSyntaxHighlightDefault = (key: SyntaxHighlightKey) =>
        syntaxHighlight[key].toLowerCase() === DEFAULT_SYNTAX_HIGHLIGHT[key].toLowerCase() &&
        syntaxBlend[key] === DEFAULT_SYNTAX_BLEND[key] &&
        syntaxReal[key] === DEFAULT_SYNTAX_REAL[key];

    const handleDefaultSyntaxHighlightKey = (key: SyntaxHighlightKey) => {
        updateSyntaxHighlight(key, DEFAULT_SYNTAX_HIGHLIGHT[key]);
        updateSyntaxBlend(key, DEFAULT_SYNTAX_BLEND[key]);
        updateSyntaxReal(key, DEFAULT_SYNTAX_REAL[key]);
    };

    const handleApplyPreset = (presetId: string) => {
        const preset = THEME_PRESETS.find((p) => p.id === presetId);
        if (!preset) return; // "custom" does nothing

        const { highlight, blend, real } = resolvePreset(preset);

        if (preset.theme) updateTheme(preset.theme);

        localStorage.setItem("syntaxHighlight", JSON.stringify(highlight));
        localStorage.setItem("syntaxBlend", JSON.stringify(blend));
        localStorage.setItem("syntaxReal", JSON.stringify(real));
        setSyntaxHighlight(highlight);
        setSyntaxBlend(blend);
        setSyntaxReal(real);
    };

    const matchesPreset = (p: ThemePreset) => {
        const { highlight, blend, real } = resolvePreset(p);

        const themeMatches = Object.entries(p.theme ?? {}).every(
            ([k, v]) => String(theme[k as keyof ThemeState]).toLowerCase() === String(v).toLowerCase()
        );

        return (
            themeMatches &&
            (Object.keys(highlight) as SyntaxHighlightKey[]).every(
                (k) =>
                    syntaxHighlight[k].toLowerCase() === highlight[k].toLowerCase() &&
                    syntaxReal[k] === real[k] &&
                    (real[k] || syntaxBlend[k] === blend[k])
            )
        );
    };

    const currentPresetId = THEME_PRESETS.find(matchesPreset)?.id ?? "custom";

    const getSettingsOverrides = () => createSettingsOverrides({
        theme,
        font,
        syntax: {
            highlight: syntaxHighlight,
            blend: syntaxBlend,
            real: syntaxReal,
        },
        editor: editorSettings,
    });

    const handlePrintSettings = () => {
        console.log(JSON.stringify(getSettingsOverrides(), null, 4));
    };

    const handleExportSettings = () => {
        try {
            const file = new Blob([JSON.stringify(getSettingsOverrides(), null, 4)], {
                type: "application/json",
            });
            const url = URL.createObjectURL(file);
            const link = document.createElement("a");
            link.href = url;
            link.download = "ricwd-settings.json";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 0);
            setSettingsFileError(null);
        } catch (error) {
            console.error("Could not export settings:", error);
            setSettingsFileError(error instanceof Error ? error.message : "Could not export settings.");
        }
    };

    const applyImportedSettings = (settings: SettingsOverrides) => {
        if (settings.theme) updateTheme(settings.theme);
        if (settings.font) updateFont(settings.font);
        if (settings.syntax?.highlight) {
            const updated = { ...syntaxHighlight, ...settings.syntax.highlight };
            localStorage.setItem("syntaxHighlight", JSON.stringify(updated));
            setSyntaxHighlight(updated);
        }
        if (settings.syntax?.blend) {
            const updated = { ...syntaxBlend, ...settings.syntax.blend };
            localStorage.setItem("syntaxBlend", JSON.stringify(updated));
            setSyntaxBlend(updated);
        }
        if (settings.syntax?.real) {
            const updated = { ...syntaxReal, ...settings.syntax.real };
            localStorage.setItem("syntaxReal", JSON.stringify(updated));
            setSyntaxReal(updated);
        }
        if (settings.editor) updateEditorSettings(settings.editor);
    };

    const handleImportSettings = async (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        if (!file) return;

        try {
            const contents: unknown = JSON.parse(await file.text());
            const settings = parseSettingsOverrides(contents);
            applyImportedSettings(settings);
            setSettingsFileError(null);
        } catch (error) {
            console.error("Could not import settings:", error);
            setSettingsFileError(error instanceof Error ? error.message : "Could not import settings.");
        } finally {
            input.value = "";
        }
    };

    return (
        <main
            className="ascroll-y"
            style={{ width: "stretch" }}
        >
            <div className="main-body">
                <h2 className="text-label font-bold">Appearance</h2>
                {
                    // Theme Section
                }

                <h4 className="text-label font-bold">Theme</h4>

                <div className="box-hole">
                    
                    <div className="row-group">
                        <span className="text-main-name">
                            <i className="icon">colors</i>
                            <p>Theme Color</p>
                        </span>
                        <MenuSelect
                            value="color"
                            options={[{ value: "color", label: "Theme Color" }]}
                            trigger={({ getInputProps }) => (<>
                                <button
                                    {...getInputProps({
                                        className: "section-color-label",
                                        "aria-label": "Choose theme color",
                                    })}
                                    style={{ "--this-label-color": theme.color } as React.CSSProperties}
                                />
                            </>)}
                            content={
                                <div className="ml-[12px] mr-[12px] mt-[8px] mb-[8px]">
                                    <ColorPicker
                                        value={theme.color}
                                        onChange={(color) => {
                                            if (color !== null) updateTheme({ color });
                                        }}
                                        hasNone={false}
                                    />
                                </div>
                            }
                            onChange={() => undefined}
                        />
                    </div>

                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">palette</i>
                            <p>Appearance</p>
                        </span>
                        <MenuSelect
                            id="theme-scheme"
                            value={theme.scheme}
                            options={[
                                { value: "system", label: "System" },
                                { value: "light", label: "Light" },
                                { value: "dark", label: "Dark" },
                            ]}
                            onChange={(newValue) => updateTheme({ scheme: newValue })}
                        />
                    </div>

                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">contrast</i>
                            <p>Contrast</p>
                        </span>
                        <MenuSelect
                            id="theme-contrast"
                            value={theme.contrast}
                            options={[
                                { value: "system", label: "System" },
                                { value: "normal", label: "Normal" },
                                { value: "mc", label: "Medium Contrast" },
                                { value: "hc", label: "High Contrast" },
                            ]}
                            onChange={(newValue) => updateTheme({ contrast: newValue })}
                        />
                    </div>

                    <div className="row-group long">
                        
                        <span className="text-main-name">
                            <i className="icon">brightness_6</i>
                            <p>Lightness</p>
                        </span>
                        <div className="btn-group w-[stretch]">
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${theme.brightness - 1 < -30 ? "disabled" : ""}`}
                                onClick={() => updateTheme({brightness: clamp(theme.brightness - 1, -30, 30)})}
                            ><i className="icon">remove</i>
                            </button>
                            <Slider
                                value={theme.brightness}
                                min={-30}
                                max={30}
                                step={1}
                                size="small"
                                onChange={(value) => updateTheme({brightness: value})}
                            />
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${theme.brightness + 1 > 30 ? "disabled" : ""}`}
                                onClick={() => updateTheme({brightness: clamp(theme.brightness + 1, -30, 30)})}
                            ><i className="icon">add</i>
                            </button>
                        </div>
                    </div>
                    
                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">style</i>
                            <p>Presets</p>
                        </span>
                        <MenuSelect
                            id="theme-preset"
                            value={currentPresetId}
                            options={[
                                ...THEME_PRESETS.map((p) => ({ value: p.id, label: p.label, description: p.description })),
                                { value: "custom", label: "Custom" },
                            ]}
                            onChange={handleApplyPreset}
                        />
                    </div>
                </div>

                {
                    // Reset Defalt for Theme
                }

                <button
                    type="button"
                    className="btn medium primary w-48! justify-center! mb-[8px]"
                    onClick={handleDefaultTheme}
                ><i className="icon">settings_backup_restore</i>Reset
                </button>

                {
                    // Fonts Section
                }

                <h4 className="text-label font-bold">Font Size</h4>

                <div className="box-hole">
                    <button
                        className="row-group section-collapsable"
                        aria-expanded={isTabSizeOpen}
                        onClick={() => handleOnClickCollapsable("fontsize")}
                    >
                        <span className="text-main-name">
                            <i className="icon">format_size</i>
                            <p>Font Size</p>
                        </span>
                        <span className="value-label">{`${font.sansSize}px`}</span>
                    </button>
                    
                    <div
                        className={`this section-collapsable-content syntax-collapsible-panel ${isFontSizeOpen ? "open" : ""}`}
                        aria-hidden={!isFontSizeOpen}
                        inert={!isFontSizeOpen}
                    >
                        <div 
                            data-auto-size-transition="height"
                            className="row-group btn-group"
                        >
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${font.sansSize - 1 < 12 ? "disabled" : ""}`}
                                onClick={() => updateFont({ sansSize: clamp(font.sansSize - 1, 12, 28) })}
                            ><i className="icon">remove</i>
                            </button>
                            <Slider
                                value={font.sansSize}
                                min={12}
                                max={28}
                                step={1}
                                size="small"
                                onChange={(value) => updateFont({ sansSize: value })}
                            />
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${font.sansSize + 1 > 28 ? "disabled" : ""}`}
                                onClick={() => updateFont({ sansSize: clamp(font.sansSize + 1, 12, 28) })}
                            ><i className="icon">add</i>
                            </button>
                        </div>
                    </div>

                    <button
                        className="row-group section-collapsable"
                        aria-expanded={isTabSizeOpen}
                        onClick={() => handleOnClickCollapsable("codesize")}
                    >
                        <span className="text-main-name">
                            <i className="icon">format_size</i>
                            <p>Code Font Size</p>
                        </span>
                        <span className="value-label">{`${font.codeSize}px`}</span>
                    </button>
                    
                    <div
                        className={`this section-collapsable-content syntax-collapsible-panel ${isCodeFontSizeOpen ? "open" : ""}`}
                        aria-hidden={!isCodeFontSizeOpen}
                        inert={!isCodeFontSizeOpen}
                    >
                        <div 
                            data-auto-size-transition="height"
                            className="row-group btn-group"
                        >
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${font.codeSize - 1 < 10 ? "disabled" : ""}`}
                                onClick={() => updateFont({ codeSize: clamp(font.codeSize - 1, 10, 28) })}
                            ><i className="icon">remove</i>
                            </button>
                            <Slider
                                value={font.codeSize}
                                min={12}
                                max={28}
                                step={1}
                                size="small"
                                onChange={(value) => updateFont({ codeSize: value })}
                            />
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${font.codeSize + 1 > 28 ? "disabled" : ""}`}
                                onClick={() => updateFont({ codeSize: clamp(font.codeSize + 1, 10, 28) })}
                            ><i className="icon">add</i>
                            </button>
                        </div>
                    </div>
                </div>

                <h4 className="text-label font-bold">Fontface</h4>

                <div className="box-hole">
                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">brand_family</i>
                            <p>Main Font</p>
                        </span>
                        <MenuSelect
                            id="font-sans"
                            value={font.sans}
                            options={FONT_SANS_OPTIONS}
                            onChange={(newValue) => updateFont({ sans: newValue })}
                        />
                    </div>

                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">brand_family</i>
                            <p>Code Font</p>
                        </span>
                        <MenuSelect
                            id="font-code"
                            value={font.code}
                            options={FONT_CODE_OPTIONS}
                            onChange={(newValue) => updateFont({ code: newValue })}
                        />
                    </div>
                </div>

                {
                    // Reset Defalt for Fonts
                }

                <button
                    type="button"
                    className="btn medium primary w-48! justify-center! mb-[8px]"
                    onClick={handleDefaultFont}
                ><i className="icon">settings_backup_restore</i>Reset
                </button>

                <h4 className="text-label font-bold">Code Editor</h4>

                <div className="box-hole">
                    <label className="row-group section-toggle">
                        <span className="text-main-name">
                            <i className="icon">format_list_numbered</i>
                            <p>Line Numbers</p>
                        </span>
                        <input
                            type="checkbox"
                            className="switch"
                            checked={editorSettings.showLineNumbers}
                            onChange={(event) => updateEditorSettings({ showLineNumbers: event.target.checked })}
                        />
                    </label>
                    <label
                        className="row-group section-toggle"
                        aria-expanded={editorSettings.showWhitespace}
                        aria-controls="space-icons-panel"
                    >
                        <span className="text-main-name">
                            <i className="icon">space_bar</i>
                            <p>Whitespace Icons</p>
                        </span>
                        <input
                            type="checkbox"
                            className="switch"
                            checked={editorSettings.showWhitespace}
                            onChange={(event) => updateEditorSettings({ showWhitespace: event.target.checked })}
                        />
                    </label>
                    <div
                        id="space-icons-panel"
                        className={`this section-collapsable-content syntax-collapsible-panel ${editorSettings.showWhitespace ? "open" : ""}`}
                        aria-hidden={!editorSettings.showWhitespace}
                        inert={!editorSettings.showWhitespace}
                    >
                        <div
                            data-auto-size-transition="height"
                            className="row-group"
                        >
                            <div className="cbtn-group small" role="group" aria-label="Whitespace icons">
                                {WHITESPACE_ICON_OPTIONS.map(({ value, icon, label }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        className={`btn cbtn ${editorSettings.whitespaceIcons.includes(value) ? "selected" : ""}`}
                                        aria-label={label}
                                        aria-pressed={editorSettings.whitespaceIcons.includes(value)}
                                        title={label}
                                        onClick={() => toggleWhitespaceIcon(value)}
                                    >
                                        <i className="icon">{icon}</i>
                                        <span>{label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <label
                            data-auto-size-transition="height"
                            className="row-group section-toggle"
                        >
                            <span className="text-main-name">Only show spaces when selected</span>
                            <input
                                type="checkbox"
                                className="switch"
                                checked={editorSettings.whitespaceOnlyWhenSelected}
                                onChange={(event) => updateEditorSettings({
                                    whitespaceOnlyWhenSelected: event.target.checked,
                                })}
                            />
                        </label>
                    </div>
                    <button
                        className="row-group section-collapsable"
                        aria-expanded={isTabSizeOpen}
                        onClick={() => handleOnClickCollapsable("tabsize")}
                    >
                        <span className="text-main-name">
                            <i className="icon">keyboard_tab</i>
                            <p>Tab Size</p>
                        </span>
                        <span className="value-label">{`${editorSettings.tabSize} space${editorSettings.tabSize != 1 ? "s" : ""}`}</span>
                    </button>
                    
                    <div
                        className={`this section-collapsable-content syntax-collapsible-panel ${isTabSizeOpen ? "open" : ""}`}
                        aria-hidden={!isTabSizeOpen}
                        inert={!isTabSizeOpen}
                    >
                        <div 
                            data-auto-size-transition="height"
                            className="row-group btn-group"
                        >
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${editorSettings.tabSize - 1 < 1 ? "disabled" : ""}`}
                                onClick={() => updateEditorSettings({ tabSize: clamp(editorSettings.tabSize - 1, 1, 8) })}
                            ><i className="icon">remove</i>
                            </button>
                            <Slider
                                value={editorSettings.tabSize}
                                min={1}
                                max={8}
                                step={1}
                                showTicks
                                size="small"
                                onChange={(value) => updateEditorSettings({ tabSize: value })}
                            />
                            <button
                                type="button"
                                className={`btn ibtn xsmall plain ${editorSettings.tabSize + 1 > 8 ? "disabled" : ""}`}
                                onClick={() => updateEditorSettings({ tabSize: clamp(editorSettings.tabSize + 1, 1, 8) })}
                            ><i className="icon">add</i>
                            </button>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    className="btn medium primary w-48! justify-center! mb-[8px]"
                    onClick={handleDefaultEditorSettings}
                    disabled={isEditorSettingsDefault}
                ><i className="icon">settings_backup_restore</i>Reset
                </button>

                <div className="box-hole">
                    <button
                        className="row-group long section-collapsable section-dropdown"
                        aria-expanded={isSyntaxHighlightOpen}
                        onClick={() => handleOnClickCollapsable("syntax")}
                    >
                        <span className="text-main-name">
                            <i className="icon">palette</i>
                            <p>Syntax Highlights</p>
                        </span>
                        <div className="colors-stack">
                            {SYNTAX_HIGHLIGHT_OPTIONS.map(({ key }) => 
                                <div key={key} className="section-color-label -ml-[28px]" style={{"--this-label-color": `rgb(var(--md-color-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}))` } as React.CSSProperties}/>
                            )}
                        </div>
                    </button>
                    <div
                        className={`this section-collapsable-content syntax-collapsible-panel ${isSyntaxHighlightOpen ? "open" : ""}`}
                        aria-hidden={!isSyntaxHighlightOpen}
                        inert={!isSyntaxHighlightOpen}
                    >
                        {SYNTAX_HIGHLIGHT_OPTIONS.map(({ key, label }) => (
                            <div 
                                data-auto-size-transition="height"
                                className="row-group long items-center"
                                key={key}
                            >
                                <span className="text-main-name">
                                    <i className="icon">code</i>
                                    <p>{label}</p>
                                </span>
                                <div className="flex gap-[8px] items-center">
                                    <label className="ml-[4px] mr-[4px] checkbox">
                                        <input
                                            type="checkbox"
                                            checked={syntaxReal[key]}
                                            onChange={(e) => updateSyntaxReal(key, e.target.checked)}
                                        />
                                        <span>Real</span>
                                    </label>

                                    <label className={`ml-[4px] mr-[4px] checkbox ${syntaxReal[key] ? "disabled" : ""}`}>
                                        <input
                                            type="checkbox"
                                            checked={syntaxBlend[key]}
                                            disabled={syntaxReal[key]}
                                            onChange={(e) => updateSyntaxBlend(key, e.target.checked)}
                                        />
                                        <span>Harmonise</span>
                                    </label>
                                    
                                    <MenuSelect
                                        id={`syntax-${key}`}
                                        value="color"
                                        options={[{ value: "color", label }]}
                                        trigger={({ getInputProps }) => (<>
                                            <button
                                                {...getInputProps({
                                                    className: "section-color-label",
                                                    "aria-label": `Choose ${label} color`,
                                                })}
                                                style={{ "--this-label-color": syntaxHighlight[key] } as React.CSSProperties}
                                            />
                                        </>)}
                                        content={
                                            <div className="ml-[12px] mr-[12px] mt-[8px] mb-[8px]">
                                                <ColorPicker
                                                    value={syntaxHighlight[key]}
                                                    onChange={(color) => {if (color !== null) updateSyntaxHighlight(key, color);}}
                                                    hasNone={false}
                                                />
                                            </div>
                                        }
                                        onChange={() => undefined}
                                    />
                                    <div className="section-color-label" style={{ "--this-label-color": `rgb(var(--md-color-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}))` } as React.CSSProperties}/>

                                    <button
                                        type="button"
                                        className={`btn ibtn small secondary-container ${isSyntaxHighlightDefault(key) ? "disabled" : ""}`}
                                        aria-label={`Reset ${label} color`}
                                        title={`Reset ${label}`}
                                        disabled={isSyntaxHighlightDefault(key)}
                                        onClick={() => handleDefaultSyntaxHighlightKey(key)}
                                    ><span className="icon">refresh</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="box-hole">
                    <div className="row-group long">
                        <span className="text-main-name">
                            <i className="icon">visibility</i>
                            <p>Code Preview</p>
                        </span>
                        <div className="flex flex-col gap-[8px] w-full">
                            <EditorScreen who="macrosia" className="min-h-[24em]! max-h-[24em]!"
                                defaultCode={`[store/x/0][unescape/[repeat/10/\\[store\\/x\\/\\[add\\/\\[load\\/x\\]\\/1\\]\\]\\[load\\/x\\]/ ]]

[store/x/0][/
][unescape/[/
    ][repeat/10/[/
        ]\\[store\\/x\\/[/
            ]\\[add\\/[/
                ]\\[load\\/x\\]\\/1\\][/
            ]\\][/
        ]\\[load\\/x\\][/
        ] /[/
    ]][/
]]`}
                            />
                            <div className="search-details-detailbox macro">
                                <span className="flag-name">-f</span>=
                                <span className="flag-value">png</span>{` `}
                                baba
                                <span className="variant-name">:crop</span>
                                <span className="variant-value">0</span>/
                                <span className="variant-value">0</span>/
                                <span className="variant-value">24</span>/
                                <span className="variant-value">12</span>&belt
                                <span className="variant-name">:crop</span>
                                <span className="variant-value">0</span>/
                                <span className="variant-value">12</span>/
                                <span className="variant-value">24</span>/
                                <span className="variant-value">24</span>
                            </div>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    className="btn medium primary w-48! justify-center! mb-[8px]"
                    onClick={handleDefaultSyntaxHighlight}
                ><i className="icon">settings_backup_restore</i>Reset
                </button>

                <hr />

                {
                    // Info
                }
                
                <h2 className="text-label font-bold">About</h2>

                <div className="box-hole">
                    <div className="row-group long">
                        <h3 className="text-main-name">Version</h3>
                        <div
                            className="mshape-hover flex flex-col gap-[8px]"
                            onPointerEnter={(event) => {
                                const shape = event.currentTarget.querySelector<HTMLElement>(".mshape-1");
                                if (!shape) return;

                                const rotation = getShapeRotation(shape);
                                shape.classList.add("mshape-rotate-hover");
                                shape.style.setProperty("--mshape-rotation", `${rotation}deg`);
                                shape.style.removeProperty("transform");
                                shape.classList.add("mshape-rotate-loop");
                            }}
                            onPointerOut={(event) => {
                                if (
                                    event.relatedTarget instanceof Node
                                    && event.currentTarget.contains(event.relatedTarget)
                                ) return;

                                const shape = event.currentTarget.querySelector<HTMLElement>(".mshape-1");
                                if (!shape) return;

                                const rotation = getShapeRotation(shape);
                                const remainder = rotation % 30;
                                const targetRotation = remainder <= 15
                                    ? rotation - remainder
                                    : rotation + 30 - remainder;

                                shape.classList.remove("mshape-rotate-loop");
                                shape.classList.add("mshape-rotate-hover");
                                shape.style.setProperty("--mshape-rotation", `${rotation}deg`);
                                shape.style.removeProperty("transform");
                                void shape.offsetWidth;
                                shape.style.setProperty("--mshape-rotation", `${targetRotation}deg`);
                            }}
                        >
                            <Link
                                href="/settings/logs"
                                onClick={(event) => {
                                    event.preventDefault();
                                    window.location.href = buildUrlWithUrlState("/settings/logs");
                                }}
                                className="stack" style={{
                                    alignItems: "center",
                                    justifyItems: "center",
                                }}
                            >
                                <MaterialShape
                                    shape="12-sided_cookie"
                                    className="mshape-1"
                                    background="rgb(var(--md-color-tertiary-container))"
                                    size="12rem"
                                />
                                <MaterialShape
                                    shape="arrow"
                                    outlined
                                    background="rgb(var(--md-color-tertiary))"
                                    size="12rem"
                                />

                                {
                                    // Version Marker
                                    // When naming versions, letters are always at the back.
                                }

                                <div className="emph z-1 text-[2rem] text-[rgb(var(--md-color-on-tertiary-container))]! pointer-events-none">
                                    v0.150.2
                                </div>
                            </Link>
                        </div>
                    </div>
                    <a className="row-group" href="https://github.com/Siwakornpc/ROBOT-IS-CHILL-web-demo" rel="noopener noreferrer" target="_blank">
                        <h4 className="text-main-name">Github</h4>
                        Siwakornpc/ROBOT-IS-CHILL-web-demo
                        <i className="icon">chevron_right</i>
                    </a>
                    <div className="row-group long">
                        <p className="text-main-name">Contributors</p>
                        <Contributors />
                    </div>
                </div>

                {settingsFileError && <p role="alert">{settingsFileError}</p>}
                <input
                    ref={settingsFileInputRef}
                    className="hidden"
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportSettings}
                />
                <div className="btn-group settings-actions">
                    <button
                        type="button"
                        className="btn medium primary"
                        onClick={() => settingsFileInputRef.current?.click()}
                    ><i className="icon">upload</i>Import
                    </button>
                    <button
                        type="button"
                        className="btn medium secondary-container"
                        onClick={handleExportSettings}
                    ><i className="icon">download</i>Export
                    </button>
                    <button
                        type="button"
                        className="btn medium secondary-container"
                        onClick={() => {
                            handleDefaultFont();
                            handleDefaultTheme();
                            handleDefaultSyntaxHighlight();
                            handleDefaultEditorSettings();
                        }}
                    ><i className="icon">settings_backup_restore</i>Reset All
                    </button>
                </div>

            </div>
        </main>
    );
}
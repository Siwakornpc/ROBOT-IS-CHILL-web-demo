"use client";

import {
    createContext,
    createElement,
    useCallback,
    useContext,
    useId,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import ColorPicker from "@/components/md3/ColorPicker";
import MenuSelect, { type MenuOption } from "@/components/md3/MenuSelect";
import Slider from "@/components/md3/slider";
import {
    PLUGIN_SETTINGS_CHANGE_EVENT,
    runSettingsAction,
    useSettingsRenderer,
    writePluginSettings,
    type PluginSettingsValues,
} from "./PluginSettings";

type ConditionValue = string | number | boolean | null;
type SettingCondition = {
    key: string;
    equals?: ConditionValue;
    notEquals?: ConditionValue;
    truthy?: boolean;
    falsy?: boolean;
};
type ControlSize = "xsmall" | "small" | "medium" | "large" | "xlarge";
type TextInputType =
    | "text"
    | "search"
    | "url"
    | "tel"
    | "email"
    | "password"
    | "number"
    | "date"
    | "datetime-local"
    | "month"
    | "week"
    | "time";
type ButtonVariant = "primary" | "secondary-container" | "outlined" | "plain";
type SettingIcon = string | { src: string } | { markup: string };
type SettingControl = Record<string, unknown> & {
    type: string;
    visibleWhen?: SettingCondition;
};
type SettingRow = {
    type?: string;
    key?: string;
    default?: unknown;
    label?: string;
    description?: string;
    icon?: SettingIcon;
    suffixIcon?: SettingIcon;
    inputType?: TextInputType;
    placeholder?: string;
    ariaLabel?: string;
    prefix?: string;
    suffix?: string;
    visibleWhen?: SettingCondition;
    controls?: SettingControl[];
    buttons?: SettingControl[];
    children?: SettingRow[];
    collapsible?: boolean;
    defaultExpanded?: boolean;
    renderer?: string;
};
type SettingOption = {
    label: string;
    value: string;
    description?: string;
    icon?: SettingIcon;
    disabled?: boolean;
    children?: SettingOption[];
};
type SettingGroup = {
    title?: string;
    rows: SettingRow[];
    actions?: SettingControl[];
};
type SettingsDefinition = { title?: string; groups: SettingGroup[] };
type SettingsActionErrorReporter = (buttonId: string, error: string | null) => void;
type SettingsActionErrorContextValue = {
    report: SettingsActionErrorReporter;
    clear: () => void;
};

const CONTROL_TYPES = new Set(["color", "slider", "badge", "button", "buttonGroup", "segmented", "switch", "toggleButton", "text", "select", "file"]);
const CONTROL_SIZES = new Set<ControlSize>(["xsmall", "small", "medium", "large", "xlarge"]);
const BUTTON_VARIANTS = new Set<ButtonVariant>(["primary", "secondary-container", "outlined", "plain"]);
const SETTINGS_ACTION_ERROR_CONTEXT = createContext<SettingsActionErrorContextValue | null>(null);
const TEXT_INPUT_TYPES: ReadonlySet<unknown> = new Set<TextInputType>([
    "text", "search", "url", "tel", "email", "password", "number",
    "date", "datetime-local", "month", "week", "time",
]);

function isControlSize(value: unknown): value is ControlSize {
    return typeof value === "string" && CONTROL_SIZES.has(value as ControlSize);
}

function isButtonVariant(value: unknown): value is ButtonVariant {
    return typeof value === "string" && BUTTON_VARIANTS.has(value as ButtonVariant);
}

function isTextInputType(value: unknown): value is TextInputType {
    return TEXT_INPUT_TYPES.has(value);
}

function validateCondition(value: unknown, where: string): SettingCondition {
    const condition = asObject(value, where);
    if (typeof condition.key !== "string" || !condition.key) {
        throw new Error(`${where}.key must be a non-empty setting key`);
    }

    const operators = ["equals", "notEquals", "truthy", "falsy"]
        .filter(operator => Object.hasOwn(condition, operator));
    if (operators.length !== 1) {
        throw new Error(`${where} must specify exactly one condition operator`);
    }

    if (operators[0] === "equals" || operators[0] === "notEquals") {
        const expected = condition[operators[0]];
        if (
            expected !== null &&
            typeof expected !== "string" &&
            typeof expected !== "number" &&
            typeof expected !== "boolean"
        ) {
            throw new Error(`${where}.${operators[0]} must be a string, number, boolean, or null`);
        }
    } else if (typeof condition[operators[0]] !== "boolean") {
        throw new Error(`${where}.${operators[0]} must be a boolean`);
    }
    return condition as SettingCondition;
}

function validateButtonWidth(value: unknown, where: string) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) return;
    if (
        typeof value === "string" &&
        /^(?:\d+(?:\.\d+)?(?:px|rem|em|%|vw|vh|ch)|auto|fit-content|max-content|min-content)$/.test(value)
    ) return;
    throw new Error(`${where} must be a positive number or a supported CSS width`);
}

function isSvgMarkup(value: string) {
    const markup = value.trim().replace(/^<\?xml[^>]*\?>\s*/i, "");
    return (
        /^<svg\b[\s\S]*<\/svg>\s*$/i.test(markup) ||
        /^<svg\b[^>]*\/>\s*$/i.test(markup)
    );
}

function validateSettingIcon(value: unknown, where: string): SettingIcon {
    if (typeof value === "string") return value;

    const icon = asObject(value, where);
    const keys = Object.keys(icon);
    if (keys.length !== 1) {
        throw new Error(`${where} must specify exactly one of src or markup`);
    }

    if (typeof icon.src === "string") {
        const src = icon.src.replace(/^\.\//, "");
        if (
            !src ||
            !/\.svg$/i.test(src) ||
            src.startsWith("/") ||
            src.includes("\\") ||
            /[?#:]/.test(src) ||
            src.split("/").some(part => !part || part === "." || part === "..")
        ) {
            throw new Error(`${where}.src must be a relative .svg path inside the plugin`);
        }
        return { src };
    }

    if (typeof icon.markup === "string") {
        if (icon.markup.length > 131072 || !isSvgMarkup(icon.markup)) {
            throw new Error(`${where}.markup must contain a valid-looking SVG element under 128 KB`);
        }
        return { markup: icon.markup.trim() };
    }

    throw new Error(`${where} must specify a relative SVG src path or SVG markup`);
}

function validateButtonControl(button: Record<string, unknown>, where: string) {
    if (button.size !== undefined && !isControlSize(button.size)) {
        throw new Error(`${where}.size must be a supported control size`);
    }
    if (button.icon !== undefined) {
        button.icon = validateSettingIcon(button.icon, `${where}.icon`);
    }
    if (button.variant !== undefined && !isButtonVariant(button.variant)) {
        throw new Error(`${where}.variant is not a supported button style`);
    }
    if (button.iconOnly !== undefined && typeof button.iconOnly !== "boolean") {
        throw new Error(`${where}.iconOnly must be a boolean`);
    }
    if (button.square !== undefined && typeof button.square !== "boolean") {
        throw new Error(`${where}.square must be a boolean`);
    }
    if (button.width !== undefined) validateButtonWidth(button.width, `${where}.width`);
    const iconOnly = button.iconOnly === true;
    if (iconOnly && button.icon === undefined) {
        throw new Error(`${where}.icon is required for an icon-only button`);
    }
    if (iconOnly && typeof button.ariaLabel !== "string" && typeof button.label !== "string") {
        throw new Error(`${where}.ariaLabel or label is required for an icon-only button`);
    }
    if (!iconOnly && typeof button.label !== "string") {
        throw new Error(`${where}.label is required for a text button`);
    }
    if (button.ariaLabel !== undefined && typeof button.ariaLabel !== "string") {
        throw new Error(`${where}.ariaLabel must be a string`);
    }
    if (typeof button.action !== "string" || !button.action) {
        throw new Error(`${where}.action must be a non-empty action name`);
    }
}

function validateGroupActions(value: unknown, where: string): SettingControl[] {
    if (!Array.isArray(value) || value.length === 0) {
        throw new Error(`${where} must contain at least one action button`);
    }

    return value.map((entry, index) => {
        const path = `${where}[${index}]`;
        const button = asObject(entry, path);
        if (button.type !== undefined && button.type !== "button") {
            throw new Error(`${path}.type must be "button" when specified`);
        }
        if (button.visibleWhen !== undefined) {
            button.visibleWhen = validateCondition(button.visibleWhen, `${path}.visibleWhen`);
        }
        validateButtonControl(button, path);
        return { ...button, type: "button" } as SettingControl;
    });
}

function isVisible(condition: SettingCondition | undefined, values: PluginSettingsValues) {
    if (!condition) return true;
    const value = values[condition.key];
    if (Object.hasOwn(condition, "equals")) return value === condition.equals;
    if (Object.hasOwn(condition, "notEquals")) return value !== condition.notEquals;
    if (condition.truthy !== undefined) return Boolean(value) === condition.truthy;
    if (condition.falsy !== undefined) return !Boolean(value) === condition.falsy;
    return true;
}

function asObject(value: unknown, where: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error(`${where} must be an object`);
    }
    return value as Record<string, unknown>;
}

function validateSettingOptions(
    value: unknown,
    where: string,
    allowChildren: boolean,
    values = new Set<string>()
): SettingOption[] {
    if (!Array.isArray(value) || value.length === 0) {
        throw new Error(`${where} must contain at least one option`);
    }

    return value.map((entry, index) => {
        const path = `${where}[${index}]`;
        const option = asObject(entry, path);
        if (typeof option.label !== "string" || typeof option.value !== "string") {
            throw new Error(`${path} needs string label and value fields`);
        }
        if (values.has(option.value)) {
            throw new Error(`Duplicate option value "${option.value}" in ${where}`);
        }
        values.add(option.value);

        if (option.description !== undefined && typeof option.description !== "string") {
            throw new Error(`${path}.description must be a string`);
        }
        if (option.disabled !== undefined && typeof option.disabled !== "boolean") {
            throw new Error(`${path}.disabled must be a boolean`);
        }
        const parsed: SettingOption = {
            label: option.label,
            value: option.value,
        };
        if (option.description !== undefined) parsed.description = option.description;
        if (option.disabled !== undefined) parsed.disabled = option.disabled;
        if (option.icon !== undefined) {
            parsed.icon = validateSettingIcon(option.icon, `${path}.icon`);
        }
        if (option.children !== undefined) {
            if (!allowChildren) {
                throw new Error(`${path}.children are only supported by select controls`);
            }
            parsed.children = validateSettingOptions(
                option.children,
                `${path}.children`,
                true,
                values
            );
        }
        return parsed;
    });
}

function validateRows(value: unknown, where: string, keys: Set<string>): SettingRow[] {
    if (!Array.isArray(value)) throw new Error(`${where} must be an array`);

    return value.map((entry, index) => {
        const path = `${where}[${index}]`;
        const row = asObject(entry, path) as SettingRow;

        if (row.type === "custom") {
            if (typeof row.renderer !== "string" || !row.renderer) {
                throw new Error(`${path}.renderer must be a non-empty string`);
            }
        } else if (row.type === "control") {
            if (typeof row.key !== "string" || !row.key) {
                throw new Error(`${path}.key must bind the controls to a setting`);
            }
        } else {
            if (typeof row.key !== "string" || !row.key) {
                throw new Error(`${path}.key must be a non-empty string`);
            }
            if (keys.has(row.key)) throw new Error(`Duplicate setting key "${row.key}"`);
            keys.add(row.key);
        }

        if (row.label !== undefined && typeof row.label !== "string") {
            throw new Error(`${path}.label must be a string`);
        }
        if (row.icon !== undefined) {
            row.icon = validateSettingIcon(row.icon, `${path}.icon`);
        }
        if (row.type === "textField") {
            for (const [property, value] of [
                ["label", row.label],
                ["placeholder", row.placeholder],
                ["ariaLabel", row.ariaLabel],
                ["prefix", row.prefix],
                ["suffix", row.suffix],
            ] as const) {
                if (value !== undefined && typeof value !== "string") {
                    throw new Error(`${path}.${property} must be a string`);
                }
            }
            if (row.inputType !== undefined && !isTextInputType(row.inputType)) {
                throw new Error(`${path}.inputType is not a supported text input type`);
            }
            if (row.default !== undefined && typeof row.default !== "string") {
                throw new Error(`${path}.default must be a string for text field rows`);
            }
            if (row.controls !== undefined) {
                throw new Error(`${path}.controls are not supported for text field rows`);
            }
            if (row.suffixIcon !== undefined) {
                row.suffixIcon = validateSettingIcon(row.suffixIcon, `${path}.suffixIcon`);
            }
            if (row.buttons !== undefined) {
                if (!Array.isArray(row.buttons)) {
                    throw new Error(`${path}.buttons must be an array`);
                }
                row.buttons.forEach((button, buttonIndex) => {
                    const buttonPath = `${path}.buttons[${buttonIndex}]`;
                    const parsedButton = asObject(button, buttonPath);
                    if (parsedButton.type !== undefined && parsedButton.type !== "button") {
                        throw new Error(`${buttonPath}.type must be "button" when specified`);
                    }
                    if (parsedButton.visibleWhen !== undefined) {
                        parsedButton.visibleWhen = validateCondition(
                            parsedButton.visibleWhen,
                            `${buttonPath}.visibleWhen`
                        );
                    }
                    validateButtonControl(parsedButton, buttonPath);
                });
            }
        }
        if (row.visibleWhen !== undefined) {
            row.visibleWhen = validateCondition(row.visibleWhen, `${path}.visibleWhen`);
        }
        if (row.controls !== undefined) {
            if (!Array.isArray(row.controls)) {
                throw new Error(`${path}.controls must be an array`);
            }
            row.controls.forEach((control, controlIndex) => {
                const controlPath = `${path}.controls[${controlIndex}]`;
                const item = asObject(control, controlPath) as SettingControl;
                if (!CONTROL_TYPES.has(item.type)) {
                    throw new Error(`${controlPath}.type "${item.type}" is not supported`);
                }
                if (item.visibleWhen !== undefined) {
                    item.visibleWhen = validateCondition(
                        item.visibleWhen,
                        `${controlPath}.visibleWhen`
                    );
                }
                if (item.size !== undefined && !isControlSize(item.size)) {
                    throw new Error(`${controlPath}.size must be a supported control size`);
                }
                if (
                    item.size !== undefined &&
                    item.type !== "slider" &&
                    item.type !== "button" &&
                    item.type !== "segmented" &&
                    item.type !== "toggleButton"
                ) {
                    throw new Error(`${controlPath}.size is only supported for sliders, buttons, segmented controls, and toggle buttons`);
                }
                if (item.icon !== undefined) {
                    if (item.type !== "slider" && item.type !== "button") {
                        throw new Error(`${controlPath}.icon is only supported for sliders and buttons`);
                    }
                    item.icon = validateSettingIcon(item.icon, `${controlPath}.icon`);
                }
                if (item.type === "slider") {
                    if (item.showTicks !== undefined && typeof item.showTicks !== "boolean") {
                        throw new Error(`${controlPath}.showTicks must be a boolean`);
                    }
                }
                if (item.type === "toggleButton") {
                    for (const label of ["trueLabel", "falseLabel", "ariaLabel"]) {
                        if (item[label] !== undefined && typeof item[label] !== "string") {
                            throw new Error(`${controlPath}.${label} must be a string`);
                        }
                    }
                    if (item.default !== undefined && typeof item.default !== "boolean") {
                        throw new Error(`${controlPath}.default must be a boolean`);
                    }
                    if (row.default !== undefined && typeof row.default !== "boolean") {
                        throw new Error(`${path}.default must be a boolean for toggle buttons`);
                    }
                }
                if (item.type === "text") {
                    for (const property of ["label", "placeholder", "ariaLabel"]) {
                        if (item[property] !== undefined && typeof item[property] !== "string") {
                            throw new Error(`${controlPath}.${property} must be a string`);
                        }
                    }
                    if (item.inputType !== undefined && !isTextInputType(item.inputType)) {
                        throw new Error(`${controlPath}.inputType is not a supported text input type`);
                    }
                    if (item.default !== undefined && typeof item.default !== "string") {
                        throw new Error(`${controlPath}.default must be a string`);
                    }
                    if (row.default !== undefined && typeof row.default !== "string") {
                        throw new Error(`${path}.default must be a string for text controls`);
                    }
                }
                if (item.type === "button") {
                    validateButtonControl(item, controlPath);
                }
                if (item.type === "buttonGroup") {
                    if (!Array.isArray(item.buttons) || item.buttons.length === 0) {
                        throw new Error(`${controlPath}.buttons must contain at least one button`);
                    }
                    item.buttons.forEach((button, buttonIndex) => {
                        const buttonPath = `${controlPath}.buttons[${buttonIndex}]`;
                        const parsedButton = asObject(button, buttonPath);
                        if (parsedButton.type !== undefined && parsedButton.type !== "button") {
                            throw new Error(`${buttonPath}.type must be "button" when specified`);
                        }
                        if (parsedButton.visibleWhen !== undefined) {
                            parsedButton.visibleWhen = validateCondition(
                                parsedButton.visibleWhen,
                                `${buttonPath}.visibleWhen`
                            );
                        }
                        validateButtonControl(parsedButton, buttonPath);
                    });
                }
                if (item.type === "select" || item.type === "segmented") {
                    const options = validateSettingOptions(
                        item.options,
                        `${controlPath}.options`,
                        item.type === "select"
                    );
                    item.options = options;
                    if (item.type === "select" && options.some(option => option.children?.length)) {
                        const selectableValues = new Set(
                            getSelectableOptions(options).map(option => option.value)
                        );
                        for (const [defaultValue, defaultPath] of [
                            [item.default, `${controlPath}.default`],
                            [row.default, `${path}.default`],
                        ] as const) {
                            if (
                                defaultValue !== undefined &&
                                (typeof defaultValue !== "string" || !selectableValues.has(defaultValue))
                            ) {
                                throw new Error(`${defaultPath} must be a selectable leaf option value for a nested select`);
                            }
                        }
                    }
                    if (item.type === "segmented") {
                        if (item.multiple !== undefined && typeof item.multiple !== "boolean") {
                            throw new Error(`${controlPath}.multiple must be a boolean`);
                        }
                        if (item.multiple === true) {
                            const optionValues = new Set(
                                (item.options as { value: string }[]).map(option => option.value)
                            );
                            for (const [defaultValue, defaultPath] of [
                                [item.default, `${controlPath}.default`],
                                [row.default, `${path}.default`],
                            ] as const) {
                                if (
                                    defaultValue !== undefined &&
                                    (
                                        !Array.isArray(defaultValue) ||
                                        defaultValue.some(value =>
                                            typeof value !== "string" || !optionValues.has(value)
                                        )
                                    )
                                ) {
                                    throw new Error(`${defaultPath} must be an array of option values when multiple is true`);
                                }
                            }
                        }
                    }
                }
            });
        }
        if (row.children !== undefined) {
            row.children = validateRows(row.children, `${path}.children`, keys);
        }
        return row;
    });
}

function validateConditionReferences(rows: SettingRow[], keys: Set<string>) {
    for (const row of rows) {
        if (row.visibleWhen && !keys.has(row.visibleWhen.key)) {
            throw new Error(`Unknown setting key "${row.visibleWhen.key}" in visibleWhen`);
        }
        for (const control of row.controls ?? []) {
            if (control.visibleWhen && !keys.has(control.visibleWhen.key)) {
                throw new Error(`Unknown setting key "${control.visibleWhen.key}" in visibleWhen`);
            }
            if (control.type === "buttonGroup" && Array.isArray(control.buttons)) {
                for (const button of control.buttons as Record<string, unknown>[]) {
                    const condition = button.visibleWhen as SettingCondition | undefined;
                    if (condition && !keys.has(condition.key)) {
                        throw new Error(`Unknown setting key "${condition.key}" in visibleWhen`);
                    }
                }
            }
        }
        for (const button of row.buttons ?? []) {
            if (button.visibleWhen && !keys.has(button.visibleWhen.key)) {
                throw new Error(`Unknown setting key "${button.visibleWhen.key}" in visibleWhen`);
            }
        }
        if (row.children) validateConditionReferences(row.children, keys);
    }
}

function getSelectableOptions(options: SettingOption[]): SettingOption[] {
    return options.flatMap(option => {
        if (option.disabled) return [];
        if (option.children?.length) return getSelectableOptions(option.children);
        return [option];
    });
}

export function parsePluginSettingsDefinition(text: string): SettingsDefinition {
    const root = asObject(JSON.parse(text), "Settings file");
    if (!Array.isArray(root.groups)) {
        throw new Error("Settings file.groups must be an array");
    }

    const keys = new Set<string>();
    const groups = root.groups.map((value, index) => {
        const where = `Settings file.groups[${index}]`;
        const group = asObject(value, where);
        if (group.title !== undefined && typeof group.title !== "string") {
            throw new Error(`${where}.title must be a string`);
        }
        const rows = validateRows(group.rows, `${where}.rows`, keys);
        return {
            title: group.title as string | undefined,
            rows,
            actions: group.actions === undefined
                ? undefined
                : validateGroupActions(group.actions, `${where}.actions`),
        };
    });

    const declaredKeys = new Set<string>();
    const collectKeys = (rows: SettingRow[]) => {
        for (const row of rows) {
            if (row.key) declaredKeys.add(row.key);
            if (row.children) collectKeys(row.children);
        }
    };
    groups.forEach(group => collectKeys(group.rows));
    groups.forEach(group => {
        validateConditionReferences(group.rows, declaredKeys);
        for (const action of group.actions ?? []) {
            if (action.visibleWhen && !declaredKeys.has(action.visibleWhen.key)) {
                throw new Error(`Unknown setting key "${action.visibleWhen.key}" in visibleWhen`);
            }
        }
    });

    if (root.title !== undefined && typeof root.title !== "string") {
        throw new Error("Settings file.title must be a string");
    }
    return { title: root.title as string | undefined, groups };
}

function defaultForRow(row: SettingRow): unknown {
    if (row.default !== undefined) return row.default;
    if (row.type === "textField") return "";
    const control = row.controls?.find(item => item.default !== undefined);
    if (control) return control.default;

    const first = row.controls?.find(item => item.type !== "badge" && item.type !== "button");
    if (!first) return undefined;
    if (first.type === "switch" || first.type === "toggleButton") return false;
    if (first.type === "slider") return first.min ?? 0;
    if (first.type === "color") return "#000000";
    if (first.type === "segmented" && first.multiple === true) return [];
    if (first.type === "select" && Array.isArray(first.options)) {
        const options = first.options as SettingOption[];
        return options.some(option => option.children?.length)
            ? getSelectableOptions(options)[0]?.value
            : options[0]?.value;
    }
    if ((first.type === "select" || first.type === "segmented") && Array.isArray(first.options)) {
        return (first.options[0] as Record<string, unknown>)?.value;
    }
    return "";
}

export function getPluginSettingsDefaults(
    definition: SettingsDefinition
): PluginSettingsValues {
    const values: PluginSettingsValues = {};
    const visit = (rows: SettingRow[]) => {
        for (const row of rows) {
            if (row.key) {
                const value = defaultForRow(row);
                if (value !== undefined) values[row.key] = value;
            }
            if (row.children) visit(row.children);
        }
    };
    definition.groups.forEach(group => visit(group.rows));
    return values;
}

export function PluginJsonSettings({
    pluginId,
    pluginName,
    settingsText,
    files,
}: {
    pluginId: string;
    pluginName: string;
    settingsText: string;
    files: Record<string, string>;
}) {
    let definition: SettingsDefinition;
    try {
        definition = parsePluginSettingsDefinition(settingsText);
    } catch (error) {
        return (
            <p role="alert" className="text-[rgb(var(--md-color-error))]">
                Could not load {pluginName} settings: {error instanceof Error ? error.message : String(error)}
            </p>
        );
    }

    return (
        <PluginSettingsForm
            definition={definition}
            pluginId={pluginId}
            pluginName={pluginName}
            files={files}
        />
    );
}

function PluginSettingsForm({
    definition,
    pluginId,
    pluginName,
    files,
}: {
    definition: SettingsDefinition;
    pluginId: string;
    pluginName: string;
    files: Record<string, string>;
}) {
    const subscribe = useCallback((listener: () => void) => {
        const handleChange = (event: Event) => {
            const detail = (event as CustomEvent<{ pluginId: string }>).detail;
            if (detail.pluginId === pluginId) listener();
        };
        window.addEventListener(PLUGIN_SETTINGS_CHANGE_EVENT, handleChange);
        return () => window.removeEventListener(PLUGIN_SETTINGS_CHANGE_EVENT, handleChange);
    }, [pluginId]);
    const getSnapshot = useCallback(() => {
        try {
            return localStorage.getItem(`plugin-settings:${pluginId}`);
        } catch (error) {
            return `\0error:${error instanceof Error ? error.message : String(error)}`;
        }
    }, [pluginId]);
    const getServerSnapshot = useCallback(() => null, []);
    const storedValues = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
    const [error, setError] = useState<string | null>(null);

    const defaults = getPluginSettingsDefaults(definition);
    let values = defaults;
    let loadError: string | null = null;
    if (storedValues?.startsWith("\0error:")) {
        loadError = storedValues.slice("\0error:".length);
    } else if (storedValues !== null) {
        try {
            const parsed: unknown = JSON.parse(storedValues);
            if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
                throw new Error("Saved settings must be an object");
            }
            values = { ...defaults, ...parsed as PluginSettingsValues };
        } catch (parseError) {
            loadError = parseError instanceof Error ? parseError.message : String(parseError);
        }
    }

    const setValue = (key: string, value: unknown) => {
        const updated = { ...values, [key]: value };
        try {
            writePluginSettings(pluginId, updated);
            setError(null);
        } catch (writeError) {
            setError(writeError instanceof Error ? writeError.message : String(writeError));
        }
    };

    return (
        <section className="flex flex-col gap-[8px]">
            <h2 className="text-label font-bold">{definition.title || pluginName}</h2>
            {(loadError || error) && (
                <p role="alert" className="text-[rgb(var(--md-color-error))]">
                    Could not load or save plugin settings: {loadError ?? error}
                </p>
            )}
            {definition.groups.map((group, index) => (
                <div key={`${group.title ?? "group"}-${index}`}>
                    {group.title && <h4 className="text-label font-bold">{group.title}</h4>}
                    {group.rows.length > 0 && (
                        <div className="box-hole my-[8px]">
                            {group.rows.map((row, rowIndex) => (
                                <SettingsRow
                                    key={row.key ?? row.renderer ?? rowIndex}
                                    row={row}
                                    pluginId={pluginId}
                                    values={values}
                                    setValue={setValue}
                                    files={files}
                                />
                            ))}
                        </div>
                    )}
                    {group.actions?.some(action => isVisible(action.visibleWhen, values)) && (
                        <SettingsActionErrorRegion className="plugin-settings-action-errors plugin-group-action-errors">
                            <div
                                className="btn-group justify-end"
                                role="group"
                                aria-label={group.title ? `${group.title} actions` : "Settings actions"}
                            >
                                {group.actions
                                    .filter(action => isVisible(action.visibleWhen, values))
                                    .map((action, actionIndex) => (
                                        <SettingsActionButton
                                            key={`${String(action.action)}-${actionIndex}`}
                                            control={action}
                                            value={undefined}
                                            values={values}
                                            pluginId={pluginId}
                                            files={files}
                                        />
                                    ))}
                            </div>
                        </SettingsActionErrorRegion>
                    )}
                </div>
            ))}
        </section>
    );
}

function SettingsActionErrorRegion({
    children,
    className = "plugin-settings-action-errors",
}: {
    children: ReactNode;
    className?: string;
}) {
    const [errors, setErrors] = useState<Record<string, string>>({});
    const reportError = useCallback<SettingsActionErrorReporter>((buttonId, error) => {
        setErrors(current => {
            if (error === null) {
                if (!Object.hasOwn(current, buttonId)) return current;
                const next = { ...current };
                delete next[buttonId];
                return next;
            }
            if (current[buttonId] === error) return current;
            return { ...current, [buttonId]: error };
        });
    }, []);
    const clearErrors = useCallback(() => setErrors({}), []);

    return (
        <SETTINGS_ACTION_ERROR_CONTEXT.Provider value={{ report: reportError, clear: clearErrors }}>
            {children}
            {Object.entries(errors).length > 0 && (
                <div className={className}>
                    {Object.entries(errors).map(([buttonId, error]) => (
                        <p key={buttonId} role="alert">{error}</p>
                    ))}
                </div>
            )}
        </SETTINGS_ACTION_ERROR_CONTEXT.Provider>
    );
}

function SettingsTextInput({
    inputType,
    value,
    placeholder,
    ariaLabel,
    onChange,
}: {
    inputType?: TextInputType;
    value: string;
    placeholder?: string;
    ariaLabel: string;
    onChange: (value: string) => void;
}) {
    const actionErrors = useContext(SETTINGS_ACTION_ERROR_CONTEXT);
    return (
        <input
            type={isTextInputType(inputType) ? inputType : "text"}
            value={value}
            placeholder={placeholder}
            aria-label={ariaLabel}
            autoComplete="off"
            onChange={event => {
                actionErrors?.clear();
                onChange(event.currentTarget.value);
            }}
        />
    );
}

function SettingsRow({
    row,
    pluginId,
    values,
    setValue,
    files,
}: {
    row: SettingRow;
    pluginId: string;
    values: PluginSettingsValues;
    setValue: (key: string, value: unknown) => void;
    files: Record<string, string>;
}) {
    const [expanded, setExpanded] = useState(row.defaultExpanded ?? false);
    const key = row.key;
    const value = key ? values[key] : undefined;
    const switchControl = row.controls?.find(control => control.type === "switch");
    const simpleSwitch = row.controls?.length === 1 && switchControl !== undefined;
    const switchGated = Boolean(row.collapsible && switchControl && key);
    const isOpen = !row.collapsible ? true : switchGated ? value === true : expanded;
    const isRowDisclosure = Boolean(row.collapsible && !switchGated && row.children);
    const setRowValue = (nextValue: unknown) => {
        if (key) setValue(key, nextValue);
    };

    if (!isVisible(row.visibleWhen, values)) return null;

    if (row.type === "custom") {
        return (
            <CustomSettingsRow
                pluginId={pluginId}
                rendererName={row.renderer ?? ""}
                value={value}
                values={values}
                onChange={setRowValue}
            />
        );
    }

    if (row.type === "control") {
        return (
            <SettingsActionErrorRegion>
                <div className="row-group btn-group">
                    {row.controls?.map((control, index) => (
                        <SettingControlView
                            key={`${control.type}-${index}`}
                            control={control}
                            value={value}
                            values={values}
                            pluginId={pluginId}
                            files={files}
                            onChange={setRowValue}
                            sliderFill={control.type === "slider"}
                        />
                    ))}
                </div>
            </SettingsActionErrorRegion>
        );
    }

    if (row.type === "textField") {
        const buttons = row.buttons ?? [];
        const fieldLabel = typeof row.label === "string" && row.label
            ? row.label
            : undefined;
        return (
            <SettingsActionErrorRegion>
                <div className={`row-group text-field plugin-text-field-row${fieldLabel ? " has-label" : " small"}`}>
                    {row.icon && <SettingsIconView icon={row.icon} files={files} />}
                    {typeof row.prefix === "string" && <span className="plugin-text-field-adornment">{row.prefix}</span>}
                    {fieldLabel ? (
                        <span className="plugin-text-field-input">
                            <span className="text-field-label">{fieldLabel}</span>
                            <SettingsTextInput
                                inputType={row.inputType}
                                value={typeof value === "string" ? value : ""}
                                placeholder={row.placeholder ?? " "}
                                ariaLabel={row.ariaLabel ?? fieldLabel}
                                onChange={setRowValue}
                            />
                        </span>
                    ) : (
                        <SettingsTextInput
                            inputType={row.inputType}
                            value={typeof value === "string" ? value : ""}
                            placeholder={row.placeholder}
                            ariaLabel={row.ariaLabel ?? key ?? "Text setting"}
                            onChange={setRowValue}
                        />
                    )}
                    {row.suffixIcon && (
                        <span className="plugin-text-field-trailing-icon">
                            <SettingsIconView icon={row.suffixIcon} files={files} />
                        </span>
                    )}
                    {typeof row.suffix === "string" && <span className="plugin-text-field-adornment">{row.suffix}</span>}
                    {buttons.some(button => isVisible(button.visibleWhen, values)) && (
                        <span className="plugin-text-field-trailing-buttons">
                            {buttons.filter(button => isVisible(button.visibleWhen, values)).map((button, index) => (
                                <SettingsActionButton
                                    key={`${String(button.action)}-${index}`}
                                    control={{ ...button, type: "button" }}
                                    value={value}
                                    values={values}
                                    pluginId={pluginId}
                                    files={files}
                                />
                            ))}
                        </span>
                    )}
                    <span className="icon plugin-text-field-error-icon" aria-hidden="true">error</span>
                </div>
            </SettingsActionErrorRegion>
        );
    }

    return (
        <>
            <SettingsActionErrorRegion>
                {simpleSwitch ? (
                    <label className="row-group section-toggle">
                    <span className="text-main-name">
                        {row.icon && <SettingsIconView icon={row.icon} files={files} />}
                        <span className="flex flex-col">
                            <span>{row.label ?? key}</span>
                            {row.description && <small>{row.description}</small>}
                        </span>
                    </span>
                    <input
                        type="checkbox"
                        className="switch"
                        checked={value === true}
                        onChange={event => setRowValue(event.currentTarget.checked)}
                    />
                    </label>
                ) : isRowDisclosure ? (
                    <button
                        type="button"
                        className="row-group section-collapsable"
                        aria-expanded={isOpen}
                        onClick={() => setExpanded(open => !open)}
                    >
                    <span className="text-main-name">
                        {row.icon && <SettingsIconView icon={row.icon} files={files} />}
                        <span className="flex flex-col text-left">
                            <span>{row.label ?? key}</span>
                            {row.description && <small>{row.description}</small>}
                        </span>
                    </span>
                    <span className="flex items-center gap-[8px]">
                        {row.controls?.map((control, index) => (
                            <SettingControlView
                                key={`${control.type}-${index}`}
                                control={control}
                                value={value}
                                values={values}
                                pluginId={pluginId}
                                files={files}
                                onChange={setRowValue}
                            />
                        ))}
                        <i className="icon" aria-hidden="true">
                            {isOpen ? "expand_less" : "expand_more"}
                        </i>
                    </span>
                    </button>
                ) : <div className={`row-group long${row.collapsible ? " section-collapsable" : ""}`}>
                <span className="text-main-name">
                    {row.icon && <SettingsIconView icon={row.icon} files={files} />}
                    <span className="flex flex-col">
                        <span>{row.label ?? key}</span>
                        {row.description && <small>{row.description}</small>}
                    </span>
                </span>
                {row.collapsible && !switchGated && (
                    <button
                        type="button"
                        className="btn ibtn small plain"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Collapse" : "Expand"} ${row.label ?? key}`}
                        onClick={() => setExpanded(open => !open)}
                    ><i className="icon">{isOpen ? "expand_less" : "expand_more"}</i>
                    </button>
                )}
                <div className="flex items-center gap-[8px]">
                    {row.controls?.map((control, index) => (
                        <SettingControlView
                            key={`${control.type}-${index}`}
                            control={control}
                            value={value}
                            values={values}
                            pluginId={pluginId}
                            files={files}
                            onChange={setRowValue}
                        />
                    ))}
                </div>
                    </div>}
            </SettingsActionErrorRegion>
            {row.children && (
                <div
                    className={`section-collapsable-content syntax-collapsible-panel ${isOpen ? "open" : ""}`}
                    aria-hidden={!isOpen}
                    inert={!isOpen}
                >
                    {row.children?.map((child, index) => (
                        <SettingsRow
                            key={child.key ?? child.renderer ?? index}
                            row={child}
                            pluginId={pluginId}
                            values={values}
                            setValue={setValue}
                            files={files}
                        />
                    ))}
                </div>
            )}
        </>
    );
}

function CustomSettingsRow({
    pluginId,
    rendererName,
    value,
    values,
    onChange,
}: {
    pluginId: string;
    rendererName: string;
    value: unknown;
    values: PluginSettingsValues;
    onChange: (value: unknown) => void;
}) {
    const Renderer = useSettingsRenderer(pluginId, rendererName);
    return Renderer
        ? createElement(Renderer, { value, settings: values, onChange })
        : <p role="alert">Unknown custom settings renderer: {rendererName}</p>;
}

function SettingsIconView({
    icon,
    files,
}: {
    icon: SettingIcon;
    files: Record<string, string>;
}) {
    if (typeof icon === "string") return <i className="icon">{icon}</i>;

    const source = "markup" in icon ? icon.markup : files[icon.src];
    if (!source || source.length > 131072 || !isSvgMarkup(source)) {
        return (
            <span role="alert" className="text-[rgb(var(--md-color-error))]" title="Could not load SVG icon">
                SVG
            </span>
        );
    }

    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
    const iconSize = "calc(1px * var(--icon-opsz, 24))";
    if (/\bcurrentColor\b/i.test(source)) {
        return (
            <span
                className="icon flex-none"
                aria-hidden="true"
                style={{
                    width: iconSize,
                    height: iconSize,
                    backgroundColor: "currentColor",
                    maskImage: `url("${dataUrl}")`,
                    WebkitMaskImage: `url("${dataUrl}")`,
                    maskMode: "alpha",
                    maskRepeat: "no-repeat",
                    WebkitMaskRepeat: "no-repeat",
                    maskPosition: "center",
                    WebkitMaskPosition: "center",
                    maskSize: "contain",
                    WebkitMaskSize: "contain",
                }}
            />
        );
    }

    return (
        <img
            className="icon object-contain flex-none"
            src={dataUrl}
            alt=""
            aria-hidden="true"
            style={{
                width: iconSize,
                height: iconSize,
            }}
        />
    );
}

function renderMenuOptions(
    options: SettingOption[],
    files: Record<string, string>
): MenuOption<string>[] {
    return options.map(option => ({
        ...option,
        icon: typeof option.icon === "string"
            ? option.icon
            : option.icon
                ? <SettingsIconView icon={option.icon} files={files} />
                : undefined,
        children: option.children
            ? renderMenuOptions(option.children, files)
            : undefined,
    }));
}

function SettingControlView({
    control,
    value,
    values,
    pluginId,
    files,
    onChange,
    sliderFill = false,
}: {
    control: SettingControl;
    value: unknown;
    values: PluginSettingsValues;
    pluginId: string;
    files: Record<string, string>;
    onChange: (value: unknown) => void;
    sliderFill?: boolean;
}) {
    const stringValue = typeof value === "string" ? value : "";
    const numberValue = typeof value === "number" ? value : Number(control.min ?? 0);

    if (!isVisible(control.visibleWhen, values)) return null;

    switch (control.type) {
        case "color":
            return (
                <MenuSelect
                    value="color"
                    options={[{ value: "color", label: "Choose color" }]}
                    trigger={({ getInputProps }) => (
                        <button
                            {...getInputProps({
                                className: "section-color-label",
                                "aria-label": "Choose setting color",
                            })}
                            style={{ "--this-label-color": stringValue } as React.CSSProperties}
                        />
                    )}
                    content={
                        <div className="ml-[12px] mr-[12px] mt-[8px] mb-[8px]">
                            <ColorPicker
                                value={stringValue}
                                onChange={color => { if (color !== null) onChange(color); }}
                                hasNone={false}
                            />
                        </div>
                    }
                    onChange={() => undefined}
                />
            );
        case "slider":
            return (
                <Slider
                    value={numberValue}
                    min={typeof control.min === "number" ? control.min : 0}
                    max={typeof control.max === "number" ? control.max : 100}
                    step={typeof control.step === "number" ? control.step : undefined}
                    size={isControlSize(control.size)
                        ? control.size
                        : sliderFill ? "small" : "xsmall"}
                    showTicks={control.showTicks === true}
                    icon={typeof control.icon === "string"
                        ? control.icon
                        : control.icon
                            ? <SettingsIconView icon={control.icon as SettingIcon} files={files} />
                            : undefined}
                    onChange={onChange}
                    style={sliderFill
                        ? { flex: "1 1 auto", minWidth: 0 }
                        : { width: 140, flex: "none" }}
                />
            );
        case "badge":
            return (
                <span className="value-label">
                    {control.bindValue === true ? String(value ?? "") : String(control.value ?? "")}
                    {typeof control.suffix === "string" ? control.suffix : ""}
                </span>
            );
        case "button":
            return (
                <SettingsActionButton
                    control={control}
                    value={value}
                    values={values}
                    pluginId={pluginId}
                    files={files}
                />
            );
        case "buttonGroup": {
            const buttons = control.buttons as Record<string, unknown>[];
            return (
                <div className="btn-group" role="group">
                    {buttons.map((button, index) => {
                        const condition = button.visibleWhen as SettingCondition | undefined;
                        if (!isVisible(condition, values)) return null;
                        return (
                            <SettingsActionButton
                                key={`${String(button.action)}-${index}`}
                                control={{ ...button, type: "button" } as SettingControl}
                                value={value}
                                values={values}
                                pluginId={pluginId}
                                files={files}
                            />
                        );
                    })}
                </div>
            );
        }
        case "select": {
            const settingOptions = control.options as SettingOption[];
            const selectableOptions = getSelectableOptions(settingOptions);
            const selected = selectableOptions.some(option => option.value === stringValue)
                ? stringValue
                : selectableOptions[0]?.value ?? settingOptions[0].value;
            return (
                <MenuSelect
                    value={selected}
                    options={renderMenuOptions(settingOptions, files)}
                    onChange={onChange}
                />
            );
        }
        case "segmented": {
            const options = control.options as {
                label: string;
                value: string;
                icon?: SettingIcon;
            }[];
            const multiple = control.multiple === true;
            const size = isControlSize(control.size) ? control.size : "small";
            const selectedValues = Array.isArray(value)
                ? value.filter((selected): selected is string =>
                    typeof selected === "string" &&
                    options.some(option => option.value === selected)
                )
                : [];
            return (
                <div className={`cbtn-group ${size}`} role="group">
                    {options.map(option => {
                        const selected = multiple
                            ? selectedValues.includes(option.value)
                            : value === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                className={`btn cbtn ${selected ? "selected" : ""}`}
                                aria-pressed={selected}
                                onClick={() => {
                                    if (!multiple) {
                                        onChange(option.value);
                                        return;
                                    }
                                    onChange(selected
                                        ? selectedValues.filter(item => item !== option.value)
                                        : [...selectedValues, option.value]);
                                }}
                            >
                                {option.icon && <SettingsIconView icon={option.icon} files={files} />}
                                {option.label}
                            </button>
                        );
                    })}
                </div>
            );
        }
        case "switch":
            return (
                <input
                    type="checkbox"
                    className="switch"
                    checked={value === true}
                    aria-label="Toggle setting"
                    onChange={event => onChange(event.currentTarget.checked)}
                />
            );
        case "toggleButton":
            return (
                <label className={`btn ${isControlSize(control.size) ? control.size : "small"} secondary-container`}>
                    <input
                        type="checkbox"
                        className="hidden"
                        checked={value === true}
                        aria-label={typeof control.ariaLabel === "string" ? control.ariaLabel : "Toggle setting"}
                        onChange={event => onChange(event.currentTarget.checked)}
                    />
                    <span className="btn-false">
                        {typeof control.falseLabel === "string" ? control.falseLabel : "Off"}
                    </span>
                    <span className="btn-true">
                        {typeof control.trueLabel === "string" ? control.trueLabel : "On"}
                    </span>
                </label>
            );
        case "text": {
            const fieldLabel = typeof control.label === "string" && control.label
                ? control.label
                : undefined;
            const placeholder = typeof control.placeholder === "string"
                ? control.placeholder
                : undefined;
            const className = `text-field${fieldLabel ? "" : " small"}${placeholder !== undefined ? " has-placeholder" : ""}`;
            return (
                <label className={className}>
                    {fieldLabel && <span className="text-field-label">{fieldLabel}</span>}
                    <input
                        type={isTextInputType(control.inputType) ? control.inputType : "text"}
                        value={stringValue}
                        placeholder={fieldLabel && placeholder === undefined ? " " : placeholder}
                        aria-label={typeof control.ariaLabel === "string"
                            ? control.ariaLabel
                            : fieldLabel ?? placeholder ?? "Text setting"}
                        autoComplete="off"
                        onChange={event => onChange(event.currentTarget.value)}
                    />
                </label>
            );
        }
        case "file":
            return (
                <input
                    type="file"
                    accept={typeof control.accept === "string" ? control.accept : undefined}
                    onChange={event => onChange(event.currentTarget.files?.[0]?.name ?? "")}
                />
            );
        default:
            return <span role="alert">Unsupported setting control</span>;
    }
}

function SettingsActionButton({
    control,
    value,
    values,
    pluginId,
    files,
}: {
    control: SettingControl;
    value: unknown;
    values: PluginSettingsValues;
    pluginId: string;
    files: Record<string, string>;
}) {
    const [error, setError] = useState<string | null>(null);
    const reportError = useContext(SETTINGS_ACTION_ERROR_CONTEXT);
    const buttonId = useId();
    const iconOnly = control.iconOnly === true;
    const square = control.square === true;
    const size = isControlSize(control.size) ? control.size : "small";
    const variant = isButtonVariant(control.variant) ? control.variant : "secondary-container";
    const width = typeof control.width === "number" || typeof control.width === "string"
        ? control.width
        : undefined;
    const label = typeof control.label === "string" ? control.label : "";
    const icon = control.icon as SettingIcon | undefined;
    const ariaLabel = typeof control.ariaLabel === "string"
        ? control.ariaLabel
        : iconOnly ? label : undefined;
    const updateError = (nextError: string | null) => {
        setError(nextError);
        reportError?.report(buttonId, nextError);
    };

    return (
        <>
            <button
                type="button"
                className={`btn${iconOnly ? " ibtn" : ""}${square ? " square" : ""} ${size} ${variant}`}
                aria-label={ariaLabel}
                style={width !== undefined ? { width, flex: "none" } : undefined}
                onClick={() => {
                    const action = control.action;
                    if (typeof action !== "string") {
                        updateError("Button settings control has no action name");
                        return;
                    }
                    updateError(null);
                    Promise.resolve()
                        .then(() => runSettingsAction(pluginId, action, value, values))
                        .then(() => updateError(null))
                        .catch(actionError => updateError(
                            actionError instanceof Error ? actionError.message : String(actionError)
                        ));
                }}
            >
                {icon && <SettingsIconView icon={icon} files={files} />}
                {!iconOnly && label}
            </button>
            {!reportError && error && <span role="alert" className="text-[rgb(var(--md-color-error))]">{error}</span>}
        </>
    );
}

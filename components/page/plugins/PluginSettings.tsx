"use client";

import { Component, useEffect, useRef, useSyncExternalStore, type ComponentType, type ReactNode } from "react";

type Render = (container: HTMLElement) => void;
type Section = { key: string; Content: ComponentType };
export type PluginSettingsValues = Record<string, unknown>;
export type PluginSettingsAction = (
    value: unknown,
    settings: PluginSettingsValues
) => void | Promise<void>;
export type PluginSettingsRendererProps = {
    value: unknown;
    settings: PluginSettingsValues;
    onChange: (value: unknown) => void;
};

const NONE: Section[] = [];
let sections: Section[] = NONE;
const listeners = new Set<() => void>();
const actions = new Map<string, PluginSettingsAction>();
const renderers = new Map<string, ComponentType<PluginSettingsRendererProps>>();
export const PLUGIN_SETTINGS_CHANGE_EVENT = "plugin-settings-change";

function notify() {
    listeners.forEach(listener => listener());
}

function registrationKey(pluginId: string, name: string) {
    return `${pluginId}/${name}`;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function addSettingsComponent(key: string, Content: ComponentType) {
    sections = [...sections.filter(section => section.key !== key), { key, Content }];
    notify();
}

export function addSettingsSection(key: string, render: Render) {
    addSettingsComponent(key, () => <PluginSection render={render} />);
}

export function removePluginSettings(pluginId: string) {
    const prefix = `${pluginId}/`;
    sections = sections.filter(section => !section.key.startsWith(prefix));
    for (const key of actions.keys()) {
        if (key.startsWith(prefix)) actions.delete(key);
    }
    for (const key of renderers.keys()) {
        if (key.startsWith(prefix)) renderers.delete(key);
    }
    notify();
}

export function registerSettingsAction(
    pluginId: string,
    name: string,
    action: PluginSettingsAction
) {
    actions.set(registrationKey(pluginId, name), action);
    notify();
}

export function runSettingsAction(
    pluginId: string,
    name: string,
    value: unknown,
    settings: PluginSettingsValues
) {
    const action = actions.get(registrationKey(pluginId, name));
    if (!action) throw new Error(`Unknown plugin settings action "${name}"`);
    return action(value, settings);
}

export function registerSettingsRenderer(
    pluginId: string,
    name: string,
    Renderer: ComponentType<PluginSettingsRendererProps>
) {
    renderers.set(registrationKey(pluginId, name), Renderer);
    notify();
}

export function useSettingsRenderer(pluginId: string, name: string) {
    const key = registrationKey(pluginId, name);
    return useSyncExternalStore(subscribe, () => renderers.get(key), () => undefined);
}

export function readPluginSettings(pluginId: string): PluginSettingsValues {
    const saved = localStorage.getItem(`plugin-settings:${pluginId}`);
    if (saved === null) return {};

    const value: unknown = JSON.parse(saved);
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new Error(`Saved settings for plugin "${pluginId}" are invalid`);
    }
    return value as PluginSettingsValues;
}

export function writePluginSettings(
    pluginId: string,
    values: PluginSettingsValues
) {
    localStorage.setItem(`plugin-settings:${pluginId}`, JSON.stringify(values));
    window.dispatchEvent(new CustomEvent(PLUGIN_SETTINGS_CHANGE_EVENT, {
        detail: { pluginId, values },
    }));
}

export function resetPluginSettings(pluginId: string) {
    localStorage.removeItem(`plugin-settings:${pluginId}`);
    window.dispatchEvent(new CustomEvent(PLUGIN_SETTINGS_CHANGE_EVENT, {
        detail: { pluginId, values: {} },
    }));
}

class PluginBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        return this.state.failed ? <p>A plugin failed to load.</p> : this.props.children;
    }
}

function PluginSection({ render }: { render: Render }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = ref.current;
        if (!container) return;
        try {
            render(container);
        } catch (error) {
            console.error("Plugin settings failed", error);
        }
        return () => container.replaceChildren();
    }, [render]);

    return <div ref={ref} />;
}

export default function PluginSettings() {
    const list = useSyncExternalStore(subscribe, () => sections, () => NONE);
    if (list.length === 0) return null;

    return (<>
        {list.map(({ key, Content }) => <PluginBoundary key={key}><Content /></PluginBoundary>)}
        <hr />
    </>);
}
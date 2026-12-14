"use client";

import { Component, useEffect, useRef, useSyncExternalStore, type ComponentType, type ReactNode } from "react";

type Render = (container: HTMLElement) => void;
type Section = { key: string; Content: ComponentType };

const NONE: Section[] = [];
let sections: Section[] = NONE;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function addSettingsComponent(key: string, Content: ComponentType) {
    sections = [...sections.filter(section => section.key !== key), { key, Content }];
    listeners.forEach(listener => listener());
}

export function addSettingsSection(key: string, render: Render) {
    addSettingsComponent(key, () => <PluginSection render={render} />);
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
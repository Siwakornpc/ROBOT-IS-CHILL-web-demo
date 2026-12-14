"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

type Render = (container: HTMLElement) => void;
type Section = { key: string; render: Render };

const NONE: Section[] = [];
let sections: Section[] = NONE;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function addSettingsSection(key: string, render: Render) {
    sections = [...sections.filter(section => section.key !== key), { key, render }];
    listeners.forEach(listener => listener());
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

    return <div className="flex flex-col" ref={ref} />;
}

export default function PluginSettings() {
    const list = useSyncExternalStore(subscribe, () => sections, () => NONE);
    if (list.length === 0) return null;

    return (<>
        {list.map(section =>
            <PluginSection
                key={section.key}
                render={section.render}
            />
        )} <hr />
    </>);
}
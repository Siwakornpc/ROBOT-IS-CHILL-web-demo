"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type PluginPack = {
    id: string;
    name: string;
    creator: string;
    version: string;
    plugin_format: number;
    icon: string;
    description: string;
};

function isPluginPack(value: unknown): value is PluginPack {
    if (typeof value !== "object" || value === null) return false;

    const pack = value as Record<string, unknown>;
    return typeof pack.id === "string" && pack.id.trim().length > 0
        && typeof pack.name === "string" && pack.name.trim().length > 0
        && typeof pack.creator === "string"
        && typeof pack.version === "string" && pack.version.trim().length > 0
        && pack.plugin_format === 1
        && typeof pack.icon === "string" && pack.icon.trim().length > 0
        && typeof pack.description === "string";
}

function hasLoadableIcon(value: unknown): value is PluginPack {
    return isPluginPack(value)
        && (value.icon.startsWith("data:image/") || value.icon.startsWith("https://"));
}

function readFileAsDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Could not read icon"));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

type PluginContextValue = {
    plugins: PluginPack[];
    installPluginFiles: (files: File[]) => Promise<boolean>;
};

const PluginContext = createContext<PluginContextValue | null>(null);

export function PluginProvider({ children }: { children: ReactNode }) {
    const [plugins, setPlugins] = useState<PluginPack[]>([]);

    useEffect(() => {
        try {
            const saved = localStorage.getItem("plugins");
            if (!saved) return;

            const parsed: unknown = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                setPlugins(parsed.filter(hasLoadableIcon));
            }
        } catch (error) {
            console.error("Could not load saved plugins", error);
        }
    }, []);

    async function installPluginFiles(files: File[]) {
        const manifestFile = files.find(file => file.name === "pack.json");
        if (!manifestFile) throw new Error("No pack.json found");

        const parsed: unknown = JSON.parse(await manifestFile.text());
        if (!isPluginPack(parsed)) {
            throw new Error("pack.json does not match the supported plugin format");
        }

        if (plugins.some(existing => existing.id === parsed.id)) {
            throw new Error(`Pack "${parsed.name}" is already installed`);
        }

        const folder = manifestFile.webkitRelativePath.replace(/[^/]+$/, "");
        const iconPath = `${folder}${parsed.icon}`;
        const iconFile = files.find(file => file.webkitRelativePath === iconPath);
        if (!iconFile) throw new Error(`Icon not found: ${parsed.icon}`);

        const importedPack = {
            ...parsed,
            icon: await readFileAsDataUrl(iconFile),
        };
        const nextPlugins = [...plugins, importedPack];

        localStorage.setItem("plugins", JSON.stringify(nextPlugins));
        setPlugins(nextPlugins);
        return true;
    }

    return (
        <PluginContext.Provider value={{ plugins, installPluginFiles }}>
            {children}
        </PluginContext.Provider>
    );
}

export function usePluginStore() {
    const context = useContext(PluginContext);
    if (!context) throw new Error("usePluginStore must be used inside PluginProvider");
    return context;
}

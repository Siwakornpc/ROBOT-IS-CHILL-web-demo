"use client";

import * as React from "react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { transformAsync } from "@babel/standalone";
import { addSettingsComponent, addSettingsSection } from "./PluginSettings";

import Slider from "@/components/md3/slider";
import MenuSelect from "@/components/md3/MenuSelect";

export type PluginPack = {
    id: string;
    name: string;
    publisher: {
        id: string,         // user id
        username: string,   // username for display, even if the name is changed, the id is not
    }
    version: string;
    plugin_format: number;
    icon: string;
    description: string;
    main?: string;
    script?: string;
    files?: Record<string, string>; // text files in the folder, by relative path
    enabled?: boolean;
};

const MODULES: Record<string, unknown> = {
    "react": React,
    "@/components/md3/slider": { __esModule: true, default: Slider },
    "@/components/md3/MenuSelect": { __esModule: true, default: MenuSelect },
};

function pluginRequire(name: string) {
    if (!(name in MODULES)) throw new Error(`Plugins can't import "${name}"`);
    return MODULES[name];
}

function isPluginPack(value: unknown): value is PluginPack {
    if (typeof value !== "object" || value === null) return false;

    const pack = value as Record<string, unknown>;
    const publisher = pack.publisher;

    if (typeof publisher !== "object" || publisher === null) return false;

    const pub = publisher as Record<string, unknown>;

    return typeof pack.id === "string" && pack.id.trim().length > 0
        && typeof pack.name === "string" && pack.name.trim().length > 0
        && typeof pub.id === "string" && /^\d+$/.test(pub.id)
        && typeof pub.username === "string" && pub.username.trim().length > 0
        && typeof pack.version === "string" && pack.version.trim().length > 0
        && pack.plugin_format === 1
        && typeof pack.icon === "string" && pack.icon.trim().length > 0
        && typeof pack.description === "string"
        && (pack.main === undefined || typeof pack.main === "string");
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

function openDb() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("plugin-store", 1);

        request.onupgradeneeded = () => request.result.createObjectStore("plugins", { keyPath: "id" });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
    const db = await openDb();
    return new Promise<T>((resolve, reject) => {
        const transaction = db.transaction("plugins", mode);
        const request = action(transaction.objectStore("plugins"));

        transaction.oncomplete = () => { db.close(); resolve(request.result); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
    });
}

async function migrateFromLocalStorage() {
    const saved = localStorage.getItem("plugins");
    if (!saved) return;

    const parsed: unknown = JSON.parse(saved);

    if (Array.isArray(parsed)) {
        for (const pack of parsed.filter(hasLoadableIcon)) {
            await withStore("readwrite", store => store.put(pack));
        }
    }
    localStorage.removeItem("plugins");
}

const ran = new Set<string>(); // stops a plugin running twice

const AsyncFunction = (async () => {}).constructor as FunctionConstructor;

function runPlugin(pack: PluginPack) {
    if (!pack.script || pack.enabled === false || ran.has(pack.id)) return;
    ran.add(pack.id);

    const api = {
        files: pack.files ?? {},
        async run(path: string) {
            const code = api.files[path];

            if (code === undefined) throw new Error(`File not found: ${path}`);

            if (/\.jsx$/.test(path)) {
                const result = await transformAsync(code, {
                    filename: path,
                    sourceType: "module",
                    presets: [["react", { runtime: "classic" }]],
                    plugins: ["transform-modules-commonjs"],
                });

                const pluginModule = { exports: {} as Record<string, unknown> };

                await new AsyncFunction(
                    "plugin",
                    "React",
                    "module",
                    "exports",
                    "require", // check MODULE
                    result?.code ?? "",
                )(api, React, pluginModule, pluginModule.exports, pluginRequire);
                
                return;
            }

            await new AsyncFunction("plugin", code)(api);
        },
        addSettings(name: string, render: (container: HTMLElement) => void) {
            addSettingsSection(`${pack.id}/${name}`, render);
        },
        addSettingsComponent(name: string, Component: React.ComponentType) {
            addSettingsComponent(`${pack.id}/${name}`, Component);
        },
    };

    new AsyncFunction("plugin", pack.script)(api)
        .catch((error: unknown) => console.error(`Plugin "${pack.name}" failed`, error));
}

type PluginContextValue = {
    plugins: PluginPack[];
    installPluginFiles: (files: File[]) => Promise<boolean>;
    togglePlugin: (id: string) => Promise<void>;
    uninstallPlugin: (id: string) => Promise<void>;
};

const PluginContext = createContext<PluginContextValue | null>(null);

export function PluginProvider({ children }: { children: ReactNode }) {
    const [plugins, setPlugins] = useState<PluginPack[]>([]);

    useEffect(() => {
        async function load() {
            await migrateFromLocalStorage();

            const saved: unknown[] = await withStore("readonly", store => store.getAll());
            const loaded = saved.filter(hasLoadableIcon);

            setPlugins(loaded);
            loaded.forEach(runPlugin);
        }

        load().catch(error => console.error("Could not load saved plugins", error));
    }, []);

    async function installPluginFiles(files: File[]) {
        const manifestFile = files.find(file => file.name === "pack.json");
        if (!manifestFile) throw new Error("No pack.json found");

        const parsed: unknown = JSON.parse(await manifestFile.text());

        if (typeof parsed !== "object" || parsed === null) {
            throw new Error("Invalid pack.json");
        }

        const pack = parsed as Record<string, unknown>;

        // Assign a temporary publisher to locally imported plugins
        if (pack.publisher === undefined) {
            pack.publisher = {
                id: "0",
                username: "Local import",
            };
        }

        if (!isPluginPack(pack)) {
            throw new Error("pack.json does not match the supported plugin format");
        }

        const parsedPack = pack as PluginPack;

        const existing = plugins.find(plugin => plugin.id === parsedPack.id);

        // Prevent replacing another publisher's plugin
        if (existing && existing.publisher.id !== parsedPack.publisher.id) {
            throw new Error(
                `Cannot update "${parsedPack.name}": publisher mismatch. ` +
                `Expected ${existing.publisher.username} (${existing.publisher.id}), ` +
                `received ${parsedPack.publisher.username} (${parsedPack.publisher.id}).`
            );
        }

        const folder = manifestFile.webkitRelativePath.replace(/[^/]+$/, "");
        const findInPack = (path: string) => {
            const fullPath = folder + path.replace(/^\.\//, "");
            const file = files.find(file => file.webkitRelativePath === fullPath);
            if (!file) throw new Error(`File not found: ${path}`);
            return file;
        };

        const textFiles: Record<string, string> = {};

        for (const file of files) {
            const path = file.webkitRelativePath;

            if (path.startsWith(folder) && /\.(js|jsx|json|html|css|txt|md)$/.test(path)) {
                textFiles[path.slice(folder.length)] = await file.text();
            }
        }

        const importedPack: PluginPack = {
            ...parsedPack,
            icon: await readFileAsDataUrl(findInPack(parsedPack.icon)),
            script: parsedPack.main ? await findInPack(parsedPack.main).text() : undefined,
            files: textFiles,
            enabled: existing?.enabled !== false,
        };

        await withStore("readwrite", store => store.put(importedPack));

        if (ran.has(importedPack.id)) {
            window.location.reload();
            return true;
        }

        setPlugins(current => current.some(plugin => plugin.id === importedPack.id)
            ? current.map(plugin => plugin.id === importedPack.id ? importedPack : plugin)
            : [...current, importedPack]);
        runPlugin(importedPack);
        return true;
    }

    async function togglePlugin(id: string) {
        const pack = plugins.find(plugin => plugin.id === id);
        if (!pack) return;

        const updated = { ...pack, enabled: pack.enabled === false };
        await withStore("readwrite", store => store.put(updated));

        if (!updated.enabled && ran.has(id)) return window.location.reload();

        setPlugins(current => current.map(plugin => plugin.id === id ? updated : plugin));
        runPlugin(updated);
    }

    async function uninstallPlugin(id: string) {
        await withStore("readwrite", store => store.delete(id));

        if (ran.has(id)) return window.location.reload();
        setPlugins(current => current.filter(plugin => plugin.id !== id));
    }

    return (
        <PluginContext.Provider value={{ plugins, installPluginFiles, togglePlugin, uninstallPlugin }}>
            {children}
        </PluginContext.Provider>
    );
}

export function usePluginStore() {
    const context = useContext(PluginContext);
    if (!context) throw new Error("usePluginStore must be used inside PluginProvider");
    return context;
}
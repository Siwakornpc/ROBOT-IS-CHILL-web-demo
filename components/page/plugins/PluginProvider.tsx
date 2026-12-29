"use client";

import * as React from "react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { transformAsync } from "@babel/standalone";
import {
    addSettingsComponent,
    addSettingsSection,
    readPluginSettings,
    registerSettingsAction,
    registerSettingsRenderer,
    removePluginSettings,
    resetPluginSettings,
    writePluginSettings,
} from "./PluginSettings";
import {
    getPluginSettingsDefaults,
    parsePluginSettingsDefinition,
} from "./PluginJsonSettings";

import * as MD3 from "@/components/md3";

export type PluginPack = {
    id: string;
    name: string;
    publisher: {
        id: string,         // user id
        username: string,   // username for display, even if the name is changed, the id is not
    }
    version: string;
    plugin_format: number;
    supported_formats?: [number, number];       // pack_format range
    icon: string;
    description: string;
    main?: string;          // main plugin runner
    settings?: string;      // main json file for settings
    script?: string;
    files?: Record<string, string>; // text files in the folder, by relative path
    enabled?: boolean;
};

const MODULES: Record<string, unknown> = {
    "react": React,
    "@/components/md3": MD3,
    "@/components/md3/ButtonWidthTransition": {
        __esModule: true,
        default: MD3.ButtonWidthTransition,
        observeElementSizeTransition: MD3.observeElementSizeTransition,
        transitionElementSize: MD3.transitionElementSize,
    },
    "@/components/md3/ColorPicker": { __esModule: true, default: MD3.ColorPicker },
    "@/components/md3/hoverTooltip": { __esModule: true, HoverTooltip: MD3.HoverTooltip },
    "@/components/md3/LoadingIndicator": { __esModule: true, default: MD3.LoadingIndicator },
    "@/components/md3/MaterialShape": { __esModule: true, default: MD3.MaterialShape },
    "@/components/md3/MenuContext": {
        __esModule: true,
        MenuProvider: MD3.MenuProvider,
        useMenu: MD3.useMenu,
    },
    "@/components/md3/MenuSelect": { __esModule: true, default: MD3.MenuSelect },
    "@/components/md3/slider": { __esModule: true, default: MD3.Slider },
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
        && typeof pack.plugin_format === "number"
            && Number.isInteger(pack.plugin_format)
            && pack.plugin_format > 0
        && (
            pack.supported_formats === undefined ||
            (
                Array.isArray(pack.supported_formats) &&
                pack.supported_formats.length === 2 &&
                pack.supported_formats.every(
                    fmt => typeof fmt === "number" &&
                        Number.isInteger(fmt) &&
                        fmt > 0
                ) &&
                pack.supported_formats[0] <= pack.supported_formats[1]
            )
        )
        && typeof pack.icon === "string" && pack.icon.trim().length > 0
        && typeof pack.description === "string"
        && (pack.main === undefined || typeof pack.main === "string")
        && (pack.settings === undefined || typeof pack.settings === "string");
}

const plugin_format = 4;

type PluginFormatStatus = "supported" | "older" | "newer";

export function getPluginFormatStatus(
    format: number,
    supported_formats: [number, number] | null = null
): PluginFormatStatus {
    if (supported_formats !== null) {
        const [min, max] = supported_formats;
        if (plugin_format < min) return "newer";
        if (plugin_format > max) return "older";
        return "supported";
    }

    if (format < plugin_format) return "older";
    if (format > plugin_format) return "newer";

    return "supported";
}

export function parsePluginPack(value: unknown): PluginPack {
    if (typeof value !== "object" || value === null) {
        throw new Error("Invalid pack.json");
    }

    const pack = { ...value as Record<string, unknown> };

    if (pack.publisher === undefined) {
        pack.publisher = {
            id: "0",
            username: "Local import",
        };
    }

    if (!isPluginPack(pack)) {
        throw new Error("Cannot parse pack.json");
    }

    return pack as PluginPack;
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
    if (
        !pack.script
        || pack.enabled === false
        || ran.has(pack.id)
    ) return;

    if (getPluginFormatStatus(pack.plugin_format, pack.supported_formats ?? null) !== "supported") {
        console.warn(`Plugin "${pack.name}" (${pack.id}) has a plugin format of ${pack.plugin_format ? pack.plugin_format : pack.supported_formats}, but the current plugin format is ${plugin_format}. If you are still using the old version, the plugin will might break or will not load properly.`);
    }

    const settingsText = pack.settings
        ? pack.files?.[pack.settings.replace(/^\.\//, "")]
        : undefined;
    const defaultSettings: Record<string, unknown> = settingsText
        ? getPluginSettingsDefaults(parsePluginSettingsDefinition(settingsText))
        : {};

    /*
        +//==================================================================\\+
        ||                                                                    ||
        ||                         PLUGINS API MODULE                         ||
        ||                                                                    ||
        +\\==================================================================//+
    */

    const api = {
        // plugin.files
        files: pack.files ?? {},

        settings: {
            get(key?: string) {
                const settings = { ...defaultSettings, ...readPluginSettings(pack.id) };
                return key === undefined ? settings : settings[key];
            },
            set(key: string, value: unknown) {
                writePluginSettings(pack.id, {
                    ...defaultSettings,
                    ...readPluginSettings(pack.id),
                    [key]: value,
                });
            },
            reset() {
                resetPluginSettings(pack.id);
            },
        },

        registerSettingsAction(name: string, action: (value: unknown, settings: Record<string, unknown>) => void | Promise<void>) {
            registerSettingsAction(pack.id, name, action);
        },

        registerSettingsRenderer(name: string, Renderer: React.ComponentType<{
            value: unknown;
            settings: Record<string, unknown>;
            onChange: (value: unknown) => void;
        }>) {
            registerSettingsRenderer(pack.id, name, Renderer);
        },

        // plugin.run()
        async run(path: string) {
            const code = api.files[path];

            if (code === undefined) throw new Error(`File not found: ${path}`);

            if (/\.(js|jsx|ts|tsx)$/.test(path)) {
                const result = await transformAsync(code, {
                    filename: path,
                    sourceType: "module",
                    presets: [["react", { runtime: "classic" }]],
                    plugins: ["transform-modules-commonjs"],
                });

                const pluginModule = { exports: {} as Record<string, unknown> };


    /*
        ===============
            IMPORTS
        ===============
    */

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
        
        // plugin.addSettings()
        addSettings(name: string, render: (container: HTMLElement) => void) {
            addSettingsSection(`${pack.id}/${name}`, render);
        },
        
        // plugin.addSettingsComponent()
        addSettingsComponent(name: string, Component: React.ComponentType) {
            addSettingsComponent(`${pack.id}/${name}`, Component);
        },

        // plugin.loadCSS()
        loadCSS(path: string) {
            const css = api.files[path];

            if (css === undefined) {
                throw new Error(`CSS file not found: ${path}`);
            }

            const style = document.createElement("style");
            style.dataset.plugin = pack.id;
            style.textContent = css;

            document.head.appendChild(style);
        }
    };

    new AsyncFunction("plugin", pack.script)(api)
        .catch((error: unknown) => console.error(`Plugin "${pack.name}" (${pack.id}) failed to load.`, error));
}

type PluginContextValue = {
    plugins: PluginPack[];
    installPluginFiles: (files: File[]) => Promise<boolean>;
    setEnabledPlugin: (id: string, enabled: boolean) => Promise<void>;
    uninstallPlugin: (id: string) => Promise<void>;
};

const PluginContext = createContext<PluginContextValue | null>(null);

export function PluginProvider({ children }: { children: ReactNode }) {
    const [plugins, setPlugins] = useState<PluginPack[]>([]);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            await migrateFromLocalStorage();
            const saved: unknown[] = await withStore(
                "readonly",
                store => store.getAll()
            );

            if (cancelled) return;

            const loaded = saved.filter(hasLoadableIcon);
            setPlugins(loaded);
            loaded.forEach(plugin => {
                if (!cancelled) runPlugin(plugin);
            });
        }

        load().catch(error => {
            if (!cancelled) {
                console.error("Could not load saved plugins", error);
            }
        });

        return () => {
            cancelled = true;
        };
    }, []);

    async function installPluginFiles(files: File[]) {
        const manifestFile = files.find(file => file.name === "pack.json");
        if (!manifestFile) throw new Error("No pack.json found");

        const parsedPack = parsePluginPack(
            JSON.parse(await manifestFile.text())
        );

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

            if (path.startsWith(folder) && /\.(js|jsx|ts|tsx|json|html|css|txt|md|svg)$/i.test(path)) {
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

        if (parsedPack.settings) {
            const settingsPath = parsedPack.settings.replace(/^\.\//, "");
            const settingsText = textFiles[settingsPath];
            if (settingsText === undefined) {
                throw new Error(`Settings file not found: ${parsedPack.settings}`);
            }
            parsePluginSettingsDefinition(settingsText);
        }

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

    async function setEnabledPlugin(id: string, enabled: boolean) {
        const pack = plugins.find(plugin => plugin.id === id);
        if (!pack) return;

        const updated = { ...pack, enabled };
        await withStore("readwrite", store => store.put(updated));

        setPlugins(current => current.map(plugin => plugin.id === id ? updated : plugin));
        runPlugin(updated);
    }

    async function uninstallPlugin(id: string) {
        await withStore("readwrite", store => store.delete(id));
        removePluginSettings(id);

        if (ran.has(id)) return window.location.reload();
        setPlugins(current => current.filter(plugin => plugin.id !== id));
    }

    return (
        <PluginContext.Provider value={{ plugins, installPluginFiles, setEnabledPlugin, uninstallPlugin }}>
            {children}
        </PluginContext.Provider>
    );
}

export function usePluginStore() {
    const context = useContext(PluginContext);
    if (!context) throw new Error("usePluginStore must be used inside PluginProvider");
    return context;
}
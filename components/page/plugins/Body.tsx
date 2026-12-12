import { useRef, useState, useEffect, type ChangeEvent } from "react";

type PluginPack = {
    id: string;
    name: string;
    creator: string;
    version: string;
    plugin_format: number;
    icon: string;
    description: string;
}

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

export default function Body({ onAddPlugin }: { onAddPlugin: () => void }) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [plugins, setPlugins] = useState<PluginPack[]>([]);
    const [searchTab, setSearchTab] = useState("find");

    useEffect(() => {
        try {
            const saved = localStorage.getItem("plugins");
            if (!saved) return;

            const parsed: unknown = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                setPlugins(parsed.filter(isPluginPack));
            }
        } catch (error) {
            console.error("Could not load saved plugins", error);
        }
    }, []);

    function handleImportPlugin() {
        fileInputRef.current?.click();
    }

    async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const input = event.currentTarget;
        try {
            const files = Array.from(input.files ?? []);
            const manifestFile = files.find(file => file.name === "pack.json");

            if (!manifestFile) {
                console.error("No pack.json found");
                return;
            }

            const parsed: unknown = JSON.parse(await manifestFile.text());
            if (!isPluginPack(parsed)) {
                throw new Error("pack.json does not match the supported plugin format");
            }
            const pack = parsed;
            if (plugins.some(existing => existing.id === pack.id)) {
                console.warn(`Pack "${pack.name}" is already imported`);
                return;
            }

            const folder = manifestFile.webkitRelativePath.replace(/[^/]+$/, "");
            const iconPath = `${folder}${pack.icon}`;
            const iconFile = files.find(file => file.webkitRelativePath === iconPath);

            if (!iconFile) throw new Error(`Icon not found: ${pack.icon}`);

            const reader = new FileReader();
            const iconDataUrl = await new Promise<string>((resolve, reject) => {
                reader.onload = () => typeof reader.result === "string"
                    ? resolve(reader.result)
                    : reject(new Error("Could not read icon"));
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(iconFile);
            });
            
            const importedPack = { ...pack, icon: iconDataUrl };

            const nextPlugins = [...plugins, importedPack];
            localStorage.setItem("plugins", JSON.stringify(nextPlugins));
            setPlugins(nextPlugins);
            console.log(importedPack);
        } catch (error) {
            console.error("Could not import plugin pack", error);
        } finally {
            input.value = "";
        }
    }

    return (
        <main className="ascroll-y" style={{ width: "stretch" }}>
            <div className="main-body">
                <div className="search">
                    <i className="icon">search</i>
                    <input
                        className="searchbar"
                        placeholder="search for plugins..."
                    />
                    <label className="btn ibtn small plain search-btn">
                        <input
                            type="checkbox"
                            className="hidden"
                        />
                        <i className="icon">regular_expression</i>
                    </label>
                </div>

                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    multiple
                    {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
                />

                <div className="cbtn-group small">
                    <button
                        type="button"
                        className={`btn cbtn ${searchTab === "find" ? "selected" : ""}`}
                        onClick={() => setSearchTab("find")}
                    >Find plugins
                    </button>
                    
                    <button
                        type="button"
                        className={`btn cbtn ${searchTab === "installed" ? "selected" : ""}`}
                        onClick={() => setSearchTab("installed")}
                    >Installed
                    </button>
                </div>

                <button
                    className="fab small primary bottom-0 inset-e-0 z-1"
                    onClick={onAddPlugin}
                >
                    <i className="icon">add</i>
                </button>

                <div className="search-results plugins h-[calc(100dvh-153px-74px)]!">
                    {plugins.map(plugin =>
                            <div key={plugin.id} className="plugin-card flex flex-col gap-[1em]">
                                <div className="flex gap-[1em]">
                                    <div>
                                        <img
                                            className="plugin-icon object-contain"
                                            src={plugin.icon}
                                            alt={`${plugin.name} icon`}
                                        />
                                    </div>
                                    <div>
                                        <h3>{plugin.name}</h3>
                                        <p className="text-[rgb(var(--md-color-primary))] text-sm">{plugin.creator}</p>
                                        <p className="plugin-description">{plugin.description}</p>
                                    </div>
                                </div>
                                <div>
                                    <button
                                        className="btn ibtn primary small pl-[16px]! pr-[16px]!"
                                    >
                                        <i className="icon">download</i>Install
                                    </button>
                                </div>
                            </div>
                        )
                    }
                </div>
            </div>
        </main>
    );
}

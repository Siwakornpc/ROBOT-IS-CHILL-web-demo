import { useState } from "react";
import { usePluginStore, getPluginFormatStatus } from "./PluginProvider";
import FindPlugins from "./FindPlugins";

export default function Body({ onAddPlugin, onSelectPlugin }: {
    onAddPlugin: () => void;
    onSelectPlugin: (id: string) => void;
}) {
    const { plugins, setEnabledPlugin, uninstallPlugin } = usePluginStore();
    const [searchTab, setSearchTab] = useState("find");
    const [query, setQuery] = useState("");
    const [useRegex, setUseRegex] = useState(false);

    return (
        <main className="ascroll-y" style={{ width: "stretch" }}>
            <div className="main-body">
                <div className="search">
                    <i className="icon">search</i>
                    <input
                        className="searchbar"
                        placeholder="search for plugins..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <label className="btn ibtn small plain search-btn">
                        <input
                            type="checkbox"
                            className="hidden"
                            checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)}
                        />
                        <i className="icon">regular_expression</i>
                    </label>
                </div>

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
                    className="fab small primary filter-select bottom-0 inset-e-0 z-1"
                    onClick={onAddPlugin}
                >
                    <i className="icon">add</i>
                </button>

                <div className="search-results plugins h-[calc(100dvh-153px-74px)]!">
                    {searchTab === "find" &&
                        <FindPlugins
                            query={query}
                            useRegex={useRegex}
                            onSelectPlugin={onSelectPlugin}
                        />
                    }
                    
                    {searchTab === "installed" && (
                        plugins.map(plugin => {
                            const plugin_status = getPluginFormatStatus(plugin.plugin_format);
                            
                            return (
                                <div
                                    key={plugin.id}
                                    className="plugin-card flex flex-col gap-[1em]"
                                    onClick={() => onSelectPlugin(plugin.id)}
                                >
                                    <div className="flex gap-[1em]">
                                        <div>
                                            <img
                                                className="plugin-icon object-contain"
                                                src={plugin.icon}
                                                alt={`${plugin.name} icon`}
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <h3>{plugin.name}</h3>
                                            <p className="text-[rgb(var(--md-color-primary))] text-sm">{plugin.version} | {plugin.publisher.username}</p>
                                            <p className="plugin-description">{plugin.description}</p>
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <button
                                            className="btn secondary-container small pl-4! pr-4!"
                                            onClick={() => uninstallPlugin(plugin.id).catch(console.error)}
                                        >
                                            <i className="icon">delete</i>Uninstall
                                        </button>
                                        <input
                                            type="checkbox"
                                            className="switch"
                                            checked={plugin.enabled}
                                            onClick={(e) => e.stopPropagation()}
                                            onChange={(e) => setEnabledPlugin(plugin.id, e.target.checked).catch(console.error)}
                                        />
                                    </div>
                                    {plugin_status === "older"
                                        ? (
                                            <div className="warning-label">
                                                <i className="icon">warning</i>This plugin is compatible for an older version!
                                            </div>
                                        ) : plugin_status === "newer"
                                        ? (
                                            <div className="warning-label">
                                                <i className="icon">warning</i>This plugin is compatible for a newer version!
                                            </div>
                                        ) : ""
                                    }
                                </div>
                            )
                        })
                    )}
                </div>
            </div>
        </main>
    );
}

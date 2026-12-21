import { useState, useEffect } from "react";
import { usePluginStore, getPluginFormatStatus } from "./PluginProvider";
import FindPlugins from "./FindPlugins";

import { PluginPack } from "./PluginProvider";
import { compareVersions } from "../settings/logs/Body";

import {
    downloadPlugin,
    loadRemotePlugins,
    type RemotePlugin
} from "./pluginRegistery";
import LoadingIndicator from "@/components/md3/LoadingIndicator";
import PluginIcon from "./PluginIcon";

import applyOverflowFade from "@/components/OverflowFade";

export function comparePluginVersions(
    installed: PluginPack[],
    remote: RemotePlugin[]
) {
    return remote.map(remotePlugin => {
        const local = installed.find(plugin => plugin.id === remotePlugin.id);

        if (!local) {
            return {
                ...remotePlugin,
                status: "not-installed" as const,
                installedVersion: null,
            };
        }

        const comparison = compareVersions(remotePlugin.version, local.version);

        return {
            ...remotePlugin,
            status: comparison > 0
                ? "update-available" as const
                : comparison < 0
                ? "local-newer" as const
                : "up-to-date" as const,
            installedVersion: local.version,
        };
    });
}

export default function Body({ onAddPlugin, onSelectPlugin }: {
    onAddPlugin: () => void;
    onSelectPlugin: (id: string) => void;
}) {
    const { plugins, setEnabledPlugin, uninstallPlugin, installPluginFiles } = usePluginStore();
    const [searchTab, setSearchTab] = useState("find");
    const [query, setQuery] = useState("");
    const [useRegex, setUseRegex] = useState(false);

    useEffect(() => {
        const savedTab = localStorage.getItem("plugins.searchtab") ?? "find";

        setSearchTab(savedTab);
        localStorage.setItem("plugins.searchtab", savedTab);
    }, []);

    const [remote, setRemote] = useState<RemotePlugin[] | null>(null);
    const [installing, setInstalling] = useState<string | null>(null);
    const [installError, setInstallError] = useState<string | null>(null);

    useEffect(() => {
        loadRemotePlugins()
            .then(setRemote)
            .catch(error => setInstallError(
                String(error.message ?? error)
            ));
    }, []);

    async function installOrUpdate(plugin: RemotePlugin) {
        setInstalling(plugin.id);
        setInstallError(null);

        try {
            const files = await downloadPlugin(plugin);
            await installPluginFiles(files);
        } catch (error) {
            setInstallError(
                error instanceof Error
                    ? error.message
                    : "Could not install plugin"
            );
        } finally {
            setInstalling(null);
        }
    }

    const comparedPlugins = remote?.map(remotePlugin => {
        const local = plugins.find(item => item.id === remotePlugin.id);

        const comparison = local
            ? compareVersions(remotePlugin.version, local.version)
            : null;

        return {
            ...remotePlugin,
            status: !local
                ? "not-installed" as const
                : comparison! > 0
                    ? "update-available" as const
                    : comparison! < 0
                        ? "local-newer" as const
                        : "up-to-date" as const,
            installedVersion: local?.version ?? null,
        };
    });

    return (
        <main style={{ width: "stretch" }}>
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
                        onClick={() => {
                            setSearchTab("find");
                            localStorage.setItem("plugins.searchtab", "find");
                        }}
                    >Find plugins
                    </button>
                    
                    <button
                        type="button"
                        className={`btn cbtn ${searchTab === "installed" ? "selected" : ""}`}
                        onClick={() => {
                            setSearchTab("installed");
                            localStorage.setItem("plugins.searchtab", "installed");
                        }}
                    >Installed
                    </button>
                </div>

                <button
                    className="fab small primary filter-select bottom-0 inset-e-0 z-1"
                    onClick={onAddPlugin}
                >
                    <i className="icon">add</i>
                </button>

                <div
                    ref={(el) => applyOverflowFade(el, "y")}
                    className="search-results plugins h-[calc(100dvh-153px)]! ascroll-y"
                >
                    {searchTab === "find" &&
                        <FindPlugins
                            query={query}
                            useRegex={useRegex}
                            remote={remote}
                            installedPlugins={plugins}
                            installing={installing}
                            error={installError}
                            onInstall={installOrUpdate}
                            onSelectPlugin={onSelectPlugin}
                        />
                    }
                    
                    {searchTab === "installed" && (
                        plugins.map(plugin => {
                            const plugin_status = getPluginFormatStatus(
                                plugin.plugin_format,
                                plugin.supported_formats ?? null
                            );

                            const remotePlugin = comparedPlugins?.find(
                                item => item.id === plugin.id
                            );

                            const updateAvailable = remotePlugin?.status === "update-available";
                            const localNewer = remotePlugin?.status === "local-newer";

                            return (
                                <div
                                    key={plugin.id}
                                    className="plugin-card flex flex-col gap-[1em]"
                                    onClick={() => onSelectPlugin(plugin.id)}
                                >
                                    <div className="flex gap-[1em]">
                                        <div>
                                            <PluginIcon
                                                className="plugin-icon object-contain"
                                                src={plugin.icon}
                                                alt={`${plugin.name} icon`}
                                            />
                                        </div>

                                        <div className="min-w-0">
                                            <h3>{plugin.name}</h3>
                                            <p className="text-[rgb(var(--md-color-primary))] text-sm">
                                                {plugin.version} | {plugin.publisher.username}
                                            </p>
                                            <p className="plugin-description">{plugin.description}</p>
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-center">
                                        <div className="flex gap-[8px]">
                                            {updateAvailable && remotePlugin && (
                                                <button
                                                    className={`btn${installing ? " ibtn" : ""} primary small`}
                                                    disabled={Boolean(installing)}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        installOrUpdate(remotePlugin);
                                                    }}
                                                >
                                                    {installing
                                                        ? <LoadingIndicator
                                                            className="icon -m-[4px]"
                                                            size="calc(1px * var(--icon-opsz) + 8px)"
                                                            color="rgb(var(--md-color-on-primary))"
                                                        />
                                                        : <><i className="icon">upgrade</i>Update</>
                                                    }
                                                </button>
                                            )}

                                            <button
                                                className="btn secondary-container small"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    uninstallPlugin(plugin.id).catch(console.error);
                                                }}
                                            >
                                                <i className="icon">delete</i>Uninstall
                                            </button>
                                        </div>

                                        <input
                                            type="checkbox"
                                            className="switch"
                                            checked={plugin.enabled}
                                            onClick={(e) => e.stopPropagation()}
                                            onChange={(e) =>
                                                setEnabledPlugin(plugin.id, e.target.checked).catch(console.error)
                                            }
                                        />
                                    </div>

                                    {updateAvailable &&
                                        <p className="generic-label update">
                                            <i className="icon">upgrade</i>
                                            Update available: {plugin.version} <i className="icon">arrow_right_alt</i> {remotePlugin?.version}
                                        </p>
                                    }

                                    {localNewer &&
                                        <div className="generic-label warning">
                                            <i className="icon">warning</i>
                                            Your installed version ({plugin.version}) is newer than GitHub's version ({remotePlugin?.version})!
                                        </div>
                                    }

                                    {plugin_status === "older"
                                        ? (
                                            <div className="generic-label warning">
                                                <i className="icon">warning</i>
                                                This plugin is for an older version
                                            </div>
                                        ) : plugin_status === "newer"
                                        ? (
                                            <div className="generic-label warning">
                                                <i className="icon">warning</i>
                                                This plugin has a higher plugin format
                                            </div>
                                        ) : ""
                                    }

                                    {installError && installing === null && (
                                        <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">
                                            {installError}
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </main>
    );
}

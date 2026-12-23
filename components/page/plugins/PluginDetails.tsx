"use client";

import { useEffect, useState } from "react";
import { usePluginStore, getPluginFormatStatus } from "./PluginProvider";
import { DiscordMarkdown } from "@/components/DiscordMarkdown";
import {
    compareVersions
} from "../settings/logs/Body";
import {
    downloadPlugin,
    loadRemotePlugins,
    type RemotePlugin,
} from "./pluginRegistery";
import LoadingIndicator from "@/components/md3/LoadingIndicator";
import { PluginJsonSettings } from "./PluginJsonSettings";
import PluginIcon from "./PluginIcon";

type DetailsProps = {
    selected: string;
    onClose: () => void;
};

export default function PluginDetails({ selected, onClose }: DetailsProps) {
    const { plugins, installPluginFiles, setEnabledPlugin, uninstallPlugin } = usePluginStore();
    const [remotePlugin, setRemotePlugin] = useState<RemotePlugin | null>(null);
    const [installing, setInstalling] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pluginTab, setPluginTab] = useState<string | null>("desc");

    useEffect(() => {
        let cancelled = false;

        setRemotePlugin(null);
        setError(null);

        loadRemotePlugins()
            .then(remote => {
                if (!cancelled) {
                    setRemotePlugin(remote.find(plugin => plugin.id === selected) ?? null);
                }
            })
            .catch(loadError => {
                if (!cancelled) {
                    setError(loadError instanceof Error
                        ? loadError.message
                        : "Could not load plugin details");
                }
            });

        return () => {
            cancelled = true;
        };
    }, [selected]);

    const installedPlugin = plugins.find(plugin => plugin.id === selected);

    // Prefer GitHub's manifest for the displayed version and metadata.
    // Fall back to the installed copy when the plugin is not in the registry.
    const plugin = remotePlugin ?? installedPlugin;

    if (!plugin) {
        return <>
            <button
                type="button"
                className="btn ibtn small plain search-close-btn"
                onClick={onClose}
                aria-label="Close plugin details"
            >
                <i className="icon">close</i>
            </button>
            <p role={error ? "alert" : undefined}>{error ?? "Loading plugin details..."}</p>
        </>;
    }

    const comparison = installedPlugin && remotePlugin
        ? compareVersions(remotePlugin.version, installedPlugin.version)
        : null;

    const updateAvailable = comparison !== null && comparison > 0;
    const localNewer = comparison !== null && comparison < 0;

    const icon = installedPlugin?.icon ?? remotePlugin?.iconUrl;
    const files = Object.keys(installedPlugin?.files ?? {}).sort();
    const readmePath = files.find(path => path.toLowerCase() === "readme.md");
    const readme = readmePath ? installedPlugin?.files?.[readmePath] : undefined;
    const pluginStatus = getPluginFormatStatus(
        plugin.plugin_format,
        plugin.supported_formats ?? null
    );
    const hasSettings = Boolean(installedPlugin?.settings ?? plugin.settings);
    
    async function installRemotePlugin() {
        if (!remotePlugin) return;

        setInstalling(true);
        setError(null);

        try {
            await installPluginFiles(await downloadPlugin(remotePlugin));
        } catch (installError) {
            setError(installError instanceof Error
                ? installError.message
                : "Could not install plugin");
        } finally {
            setInstalling(false);
        }
    }

    function handlePluginTab(tab: string) {
        setPluginTab(tab);
    }

    return (<>
        <button
            type="button"
            className="btn ibtn small plain search-close-btn"
            onClick={onClose}
            aria-label="Close plugin details"
        >
            <i className="icon">close</i>
        </button>

        <div className="search-details-contents-flexbox">

            {
                // Plugin Card
            }
            <div className="flex gap-[1em]">
                {icon && (
                    <PluginIcon
                        className="plugin-icon object-contain self-center"
                        src={icon}
                        alt={`${plugin.name} icon`}
                    />
                )}
                <div>
                    <h3 className="mr-[8px]">{plugin.name}</h3>
                    <span className="text-[rgb(var(--md-color-primary))] text-sm">
                        {plugin.version}
                        {/* {remotePlugin ? " · Latest" : ""} */}
                    </span>
                    <p className="text-[rgb(var(--md-color-primary))]">
                        {plugin.publisher.username}
                    </p>
                </div>
            </div>

            <p>{plugin.description}</p>
            <p className="text-[rgb(var(--md-color-primary))] text-xs opacity-75">{plugin.id}</p>

            {pluginStatus === "older"
                ? (
                    <div className="generic-label warning">
                        <i className="icon">warning</i>
                        This plugin is for an older version
                    </div>
                ) : pluginStatus === "newer"
                ? (
                    <div className="generic-label warning">
                        <i className="icon">warning</i>
                        This plugin has a higher plugin format
                    </div>
                ) : null
            }
            
            {
                // Plugin Manager
            }

            <div className="flex justify-between items-center gap-2">
                <div className="flex gap-2">
                    {installedPlugin && updateAvailable && remotePlugin && (
                        <button
                            type="button"
                            className={`btn${installing ? " ibtn" : ""} primary medium`}
                            disabled={installing}
                            onClick={installRemotePlugin}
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
                        type="button"
                        className={`btn${installing ? " ibtn" : ""} ${installedPlugin ? "secondary-container" : "primary"} medium`}
                        data-auto-size-transition="width"
                        disabled={installing}
                        onClick={installedPlugin
                            ? () => uninstallPlugin(installedPlugin.id).then(onClose).catch(console.error)
                            : installRemotePlugin
                        }
                    >
                        {installedPlugin
                            ? <><i className="icon">delete</i>Uninstall</>
                            : installing
                            ? <LoadingIndicator
                                className="icon -m-[4px]"
                                size="calc(1px * var(--icon-opsz) + 8px)"
                                color="rgb(var(--md-color-on-primary))"
                            />
                            : <><i className="icon">download</i>Install</>
                        }
                    </button>
                </div>

                {installedPlugin && <input
                    type="checkbox"
                    className="switch"
                    checked={installedPlugin.enabled}
                    onChange={e => setEnabledPlugin(installedPlugin.id, e.target.checked).catch(console.error)}
                />}
            </div>

            {
                // Mention Label
            }

            {updateAvailable && installedPlugin && remotePlugin &&
                <p className="generic-label update">
                    <i className="icon">upgrade</i>
                    Update available: {installedPlugin.version}
                    <i className="icon">arrow_right_alt</i>
                    {remotePlugin.version}
                </p>
            }

            {localNewer && installedPlugin && remotePlugin &&
                <div className="generic-label warning">
                    <i className="icon">warning</i>
                    Your installed version ({installedPlugin.version}) is newer than GitHub's version ({remotePlugin.version})!
                </div>
            }

            {error && (
                <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">
                    {error}
                </p>
            )}

            <hr />

            {
                // TODO: Create a handler for this btn group, then check for if there is settings
            }
            
            {hasSettings
                ? (
                    <div className="cbtn-group small">
                        <button
                            className={`btn cbtn ${pluginTab === "desc" ? "selected" : ""}`}
                            onClick={() => handlePluginTab("desc")}
                        >
                            Description
                        </button>
                        <button
                            className={`btn cbtn ${pluginTab === "settings" ? "selected" : ""}`}
                            onClick={() => handlePluginTab("settings")}
                        >
                            Settings
                        </button>
                    </div>
                ) : ""
            }
            
            {
                // Detailed Description
            }

            {readme !== undefined && pluginTab === "desc" && <DiscordMarkdown>{readme}</DiscordMarkdown>}

            {
                // Settings Tab
            }

            {hasSettings && pluginTab === "settings" && (
                installedPlugin?.settings
                    ? <PluginJsonSettings
                        pluginId={installedPlugin.id}
                        pluginName={installedPlugin.name}
                        settingsText={installedPlugin.files?.[installedPlugin.settings.replace(/^\.\//, "")] ?? ""}
                        files={installedPlugin.files ?? {}}
                    />
                    : <p>Install this plugin to configure its settings.</p>
            )}
        </div>
    </>);
}

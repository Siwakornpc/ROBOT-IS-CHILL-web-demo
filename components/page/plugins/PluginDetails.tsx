"use client";

import { useEffect, useState } from "react";
import { usePluginStore, getPluginFormatStatus } from "./PluginProvider";
import { DiscordMarkdown } from "@/components/DiscordMarkdown";
import { downloadPlugin, loadRemotePlugins, type RemotePlugin } from "./pluginRegistery";
import LoadingIndicator from "@/components/md3/LoadingIndicator"

type DetailsProps = {
    selected: string; // plugin id
    onClose: () => void;
};

export default function PluginDetails({ selected, onClose }: DetailsProps) {
    const { plugins, installPluginFiles, setEnabledPlugin, uninstallPlugin } = usePluginStore();
    const [remotePlugin, setRemotePlugin] = useState<RemotePlugin | null>(null);
    const [installing, setInstalling] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setRemotePlugin(null);
        setError(null);
        loadRemotePlugins()
            .then(remote => setRemotePlugin(remote.find(plugin => plugin.id === selected) ?? null))
            .catch(error => setError(error instanceof Error ? error.message : "Could not load plugin details"));
    }, [selected]);

    // Look it up each time, so the panel stays current after changes
    const installedPlugin = plugins.find(plugin => plugin.id === selected);
    const plugin = installedPlugin ?? remotePlugin;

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

    const icon = installedPlugin?.icon ?? remotePlugin?.iconUrl;
    const files = Object.keys(installedPlugin?.files ?? {}).sort();
    const readmePath = files.find(path => path.toLowerCase() === "readme.md");
    const readme = readmePath ? installedPlugin?.files?.[readmePath] : undefined;

    async function installRemotePlugin() {
        if (!remotePlugin) return;
        setInstalling(true);
        setError(null);

        try {
            await installPluginFiles(await downloadPlugin(remotePlugin));
        } catch (error) {
            setError(error instanceof Error ? error.message : "Could not install plugin");
        } finally {
            setInstalling(false);
        }
    }

    const plugin_status = getPluginFormatStatus(plugin.plugin_format);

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
            <div className="flex gap-[1em]">
                <img
                    className="plugin-icon object-contain self-center"
                    src={icon}
                    alt={`${plugin.name} icon`}
                />
                <div>
                    <h3 className="mr-[8px]">
                        {plugin.name}
                    </h3>
                    <span className="text-[rgb(var(--md-color-primary))] text-sm">
                        {plugin.version}    
                    </span>
                    <p className="text-[rgb(var(--md-color-primary))]">{plugin.publisher.username}</p>
                </div>
            </div>

            {plugin.description}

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

            <div className="flex justify-between items-center">
                <button
                    type="button"
                    className={`btn${installing ? " ibtn" : ""} primary medium px-4!`}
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
                        ? <LoadingIndicator className="icon -m-[4px]" size="calc(1px * var(--icon-opsz) + 8px)" color="rgb(var(--md-color-on-primary))" />
                        : <><i className="icon">download</i>Install</>
                    }
                </button>
                {installedPlugin && <input
                    type="checkbox"
                    className="switch"
                    checked={installedPlugin.enabled}
                    onChange={(e) => setEnabledPlugin(plugin.id, e.target.checked).catch(console.error)}
                />}
            </div>

            {error && <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">{error}</p>}

            <hr />
            
            {readme !== undefined && <>
                <DiscordMarkdown>{readme}</DiscordMarkdown>
            </>}
        </div>
    </>);
}
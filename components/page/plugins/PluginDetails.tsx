"use client";

import { useEffect, useState } from "react";
import { usePluginStore } from "./PluginProvider";
import { DiscordMarkdown } from "@/components/DiscordMarkdown";
import { downloadPlugin, loadRemotePlugins, type RemotePlugin } from "./pluginRegistery";

type DetailsProps = {
    selected: string; // plugin id
    onClose: () => void;
};

export default function PluginDetails({ selected, onClose }: DetailsProps) {
    const { plugins, installPluginFiles, togglePlugin, uninstallPlugin } = usePluginStore();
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

            <div className="flex gap-[8px]">
                {installedPlugin ? <>
                    <button
                        type="button"
                        className="btn ibtn primary small pl-4! pr-4!"
                        onClick={() => togglePlugin(installedPlugin.id).catch(console.error)}
                    >
                        {installedPlugin.enabled === false ? "Enable" : "Disable"}
                    </button>
                    <button
                        type="button"
                        className="btn ibtn secondary-container small pl-4! pr-4!"
                        onClick={() => uninstallPlugin(installedPlugin.id).then(onClose).catch(console.error)}
                    >
                        Uninstall
                    </button>
                </> : <button
                    type="button"
                    className="btn ibtn primary small pl-4! pr-4!"
                    disabled={installing}
                    onClick={installRemotePlugin}
                >
                    {installing ? "Installing..." : "Install"}
                </button>}
            </div>

            {error && <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">{error}</p>}

            <hr />
            
            {readme !== undefined && <>
                <DiscordMarkdown>{readme}</DiscordMarkdown>
            </>}
        </div>
    </>);
}
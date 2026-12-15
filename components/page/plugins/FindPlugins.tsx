"use client";

import { useEffect, useState } from "react";
import { usePluginStore, getPluginFormatStatus } from "./PluginProvider";
import { downloadPlugin, loadRemotePlugins, type RemotePlugin } from "./pluginRegistery";
import LoadingIndicator from "@/components/md3/LoadingIndicator"

export default function FindPlugins({ query, useRegex, onSelectPlugin }: {
    query: string;
    useRegex: boolean;
    onSelectPlugin: (id: string) => void;
}) {
    const { plugins, installPluginFiles } = usePluginStore();
    const [remote, setRemote] = useState<RemotePlugin[] | null>(null);
    const [installing, setInstalling] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadRemotePlugins().then(setRemote).catch(error => setError(String(error.message ?? error)));
    }, []);

    let matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());

    if (useRegex) {
        try {
            const pattern = new RegExp(query, "i");
            matches = text => pattern.test(text);
        } catch {
            return <p>Invalid regular expression</p>;
        }
    }

    async function install(plugin: RemotePlugin) {
        setInstalling(plugin.id);
        setError(null);

        try {
            await installPluginFiles(await downloadPlugin(plugin));
        } catch (error) {
            setError(error instanceof Error ? error.message : "Could not install plugin");
        } finally {
            setInstalling(null);
        }
    }

    if (!remote) return error ??
        <LoadingIndicator className="absolute! h-full!" size="max(min(10dvw, 240px), 48px)" />;

    const results = remote.filter(plugin =>
        [plugin.name, plugin.publisher.id, plugin.description].some(matches)
    );

    return (<>
        {results.length === 0 &&
            <p>No plugins found</p>
        }

        {results.map(plugin => {
            const installed = plugins.find(item => item.id === plugin.id);
            const upToDate = installed?.version === plugin.version;
            const plugin_status = getPluginFormatStatus(plugin.plugin_format);

            return (
                <div
                    key={plugin.id}
                    className="plugin-card flex flex-col gap-[1em]"
                    onClick={() => onSelectPlugin(plugin.id)}
                >
                    <div className="flex gap-[1em]">
                        <div>
                            <img className="plugin-icon object-contain" src={plugin.iconUrl} alt={`${plugin.name} icon`} />
                        </div>
                        <div className="min-w-0">
                            <h3>{plugin.name}</h3>
                            <p className="text-[rgb(var(--md-color-primary))] text-sm">{plugin.version} | {plugin.publisher.username}</p>
                            <p className="plugin-description">{plugin.description}</p>
                        </div>
                    </div>

                    <div className="flex">
                        <button
                            type="button"
                            className={`btn${installing === plugin.id ? " ibtn" : ""} primary small${installed ? " disabled" : ""}`}
                            data-auto-size-transition="width"
                            disabled={upToDate || Boolean(installing) || Boolean(installed)}
                            onClick={(e) => { e.stopPropagation(); install(plugin); }}
                        >
                            {installing === plugin.id
                                ? <LoadingIndicator className="icon -m-[4px]" size="calc(1px * var(--icon-opsz) + 8px)" color="rgb(var(--md-color-on-primary))" />
                                : upToDate
                                ? <><i className="icon">download_done</i>Installed</>
                                : installed
                                ? <><i className="icon">upgrade</i>Update</>
                                : <><i className="icon">download</i>Install</>
                            }
                        </button>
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

                    {error &&
                        <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">{error}</p>
                    }
                </div>
            );
        })}
    </>);
}
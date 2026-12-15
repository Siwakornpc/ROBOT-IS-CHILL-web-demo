
"use client";

import { getPluginFormatStatus, type PluginPack } from "./PluginProvider";
import { type RemotePlugin } from "./pluginRegistery";
import { compareVersions } from "../settings/logs/Body";
import LoadingIndicator from "@/components/md3/LoadingIndicator";

export default function FindPlugins({
    query,
    useRegex,
    remote,
    installedPlugins,
    installing,
    error,
    onInstall,
    onSelectPlugin,
}: {
    query: string;
    useRegex: boolean;
    remote: RemotePlugin[] | null;
    installedPlugins: PluginPack[];
    installing: string | null;
    error: string | null;
    onInstall: (plugin: RemotePlugin) => void;
    onSelectPlugin: (id: string) => void;
}) {
    let matches = (text: string) =>
        text.toLowerCase().includes(query.toLowerCase());

    if (useRegex) {
        try {
            const pattern = new RegExp(query, "i");
            matches = text => pattern.test(text);
        } catch {
            return <p>Invalid regular expression</p>;
        }
    }

    if (!remote) {
        return (
            <span className="search-loading" role="status">
                <LoadingIndicator size="max(min(10dvw, 240px), 48px)" />
            </span>
        );
    }

    const results = remote.filter(plugin =>
        [plugin.name, plugin.publisher.id, plugin.description].some(matches)
    );

    return (<>
        {results.length === 0 &&
            <p>No plugins found</p>
        }

        {results.map(plugin => {
            const installed = installedPlugins.find(
                item => item.id === plugin.id
            );

            const comparison = installed
                ? compareVersions(plugin.version, installed.version)
                : null;

            const upToDate = comparison === 0;
            const updateAvailable = comparison !== null && comparison > 0;
            const localNewer = comparison !== null && comparison < 0;

            const plugin_status = getPluginFormatStatus(
                plugin.plugin_format,
                plugin.supported_formats ?? null
            );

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
                                src={plugin.iconUrl}
                                alt={`${plugin.name} icon`}
                            />
                        </div>
                        <div className="min-w-0">
                            <h3>{plugin.name}</h3>
                            <p className="text-[rgb(var(--md-color-primary))] text-sm">
                                {plugin.version} | {plugin.publisher.username}
                            </p>
                            <p className="plugin-description">
                                {plugin.description}
                            </p>
                        </div>
                    </div>

                    <div className="flex">
                        <button
                            type="button"
                            className={`btn primary small pl-4! pr-4!${
                                Boolean(installing) ||
                                upToDate ||
                                localNewer ||
                                Boolean(installed && !updateAvailable) ? " disabled" : ""}`
                            }
                            data-auto-size-transition="width"
                            disabled={
                                Boolean(installing) ||
                                upToDate ||
                                localNewer ||
                                Boolean(installed && !updateAvailable)
                            }
                            onClick={e => {
                                e.stopPropagation();
                                onInstall(plugin);
                            }}
                        >
                            {installing === plugin.id
                                ? <LoadingIndicator
                                    className="-m-[4px]"
                                    size="calc(1px * var(--icon-opsz) + 8px)"
                                    color="rgb(var(--md-color-on-primary))"
                                />
                                : upToDate
                                    ? <><i className="icon">download_done</i>Installed</>
                                    : updateAvailable
                                    ? <><i className="icon">upgrade</i>Update</>
                                    : localNewer
                                    ? <>Local version is newer</>
                                    : <><i className="icon">download</i>Install</>
                            }
                        </button>
                    </div>

                    {updateAvailable &&
                        <p className="generic-label update">
                            <i className="icon">upgrade</i>
                            Update available: {installed?.version} <i className="icon">arrow_right_alt</i> {plugin.version}
                        </p>
                    }

                    {localNewer &&
                        <div className="generic-label warning">
                            <i className="icon">warning</i>
                            Your installed version is newer than GitHub's version!
                        </div>
                    }

                    {plugin_status === "older"
                        ? (<div className="generic-label warning">
                                <i className="icon">warning</i>This plugin is compatible for an older version!
                            </div>
                        ) : plugin_status === "newer"
                        ? (<div className="generic-label warning">
                                <i className="icon">warning</i>This plugin has a higher plugin format!
                            </div>
                        ) : ""
                    }



                    {error && installing === null && (
                        <p role="alert" className="text-sm text-[rgb(var(--md-color-error))]">
                            {error}
                        </p>
                    )}
                </div>
            );
        })}
    </>);
}
"use client";

import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type DragEvent,
} from "react";

import {
    usePluginStore,
    parsePluginPack,
    getPluginFormatStatus,
    type PluginPack,
} from "./PluginProvider";
import { compareVersions } from "../settings/logs/Body";
import { loadRemotePlugins, type RemotePlugin } from "./pluginRegistery";
import PluginIcon from "./PluginIcon";

type PluginUploadPanelProps = {
    onClose: () => void;
};

type DroppedEntry = {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    file: (success: (file: File) => void, error: (error: DOMException) => void) => void;
    createReader: () => {
        readEntries: (
            success: (entries: DroppedEntry[]) => void,
            error: (error: DOMException) => void,
        ) => void;
    };
};

function readDroppedFile(entry: DroppedEntry, relativePath: string) {
    return new Promise<File[]>((resolve, reject) => {
        entry.file((file) => {
            Object.defineProperty(file, "webkitRelativePath", {
                configurable: true,
                value: `${relativePath}${entry.name}`,
            });
            resolve([file]);
        }, reject);
    });
}

async function readDroppedEntries(entries: DroppedEntry[], relativePath = "") {
    const files: File[] = [];

    for (const entry of entries) {
        if (entry.isFile) {
            files.push(...await readDroppedFile(entry, relativePath));
            continue;
        }

        if (!entry.isDirectory) continue;

        const reader = entry.createReader();
        const directoryFiles: DroppedEntry[] = [];
        while (true) {
            const batch = await new Promise<DroppedEntry[]>((resolve, reject) => {
                reader.readEntries(resolve, reject);
            });
            if (batch.length === 0) break;
            directoryFiles.push(...batch);
        }

        files.push(...await readDroppedEntries(directoryFiles, `${relativePath}${entry.name}/`));
    }

    return files;
}

async function getDroppedFiles(items: DataTransferItemList) {
    const files: File[] = [];

    for (const item of Array.from(items)) {
        const entry = (item as DataTransferItem & { webkitGetAsEntry?: () => DroppedEntry | null })
            .webkitGetAsEntry?.();

        if (entry) {
            files.push(...await readDroppedEntries([entry as unknown as DroppedEntry]));
        } else {
            const file = item.getAsFile();
            if (file) files.push(file);
        }
    }

    return files;
}

async function readPluginManifest(files: File[]) {
    const manifestFile = files.find(file => file.name === "pack.json");

    if (!manifestFile) {
        throw new Error("Could not find pack.json");
    }

    const content = await manifestFile.text();
    const manifest = parsePluginPack(JSON.parse(content));

    const folder = manifestFile.webkitRelativePath.replace(/[^/]+$/, "");
    const iconPath = manifest.icon.replace(/^\.\//, "");

    const iconFile = files.find(
        file => file.webkitRelativePath === folder + iconPath
    );

    if (!iconFile) {
        throw new Error(`Could not find plugin icon: ${manifest.icon}`);
    }

    return {
        manifest,
        iconUrl: URL.createObjectURL(iconFile),
    };
}

export default function PluginUploadPanel({ onClose }: PluginUploadPanelProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { installPluginFiles } = usePluginStore();
    const [files, setFiles] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [plugin, setPlugin] = useState<PluginPack | null>(null);
    const [previewIcon, setPreviewIcon] = useState<string | null>(null);
    const [remotePlugins, setRemotePlugins] = useState<RemotePlugin[] | null>(null);

    useEffect(() => {
        let cancelled = false;

        loadRemotePlugins()
            .then(remote => {
                if (!cancelled) setRemotePlugins(remote);
            })
            .catch(loadError => {
                console.warn("Could not check plugin versions against GitHub", loadError);
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const remotePlugin = plugin
        ? remotePlugins?.find(item => item.id === plugin.id)
        : undefined;

    const comparison = plugin && remotePlugin
        ? compareVersions(remotePlugin.version, plugin.version)
        : null;

    const updateAvailable = comparison !== null && comparison > 0;
    const localNewer = comparison !== null && comparison < 0;

    const plugin_status = plugin
        ? getPluginFormatStatus(
            plugin.plugin_format, 
            plugin.supported_formats ?? null
        )
        : null;

    useEffect(() => {
        return () => {
            if (previewIcon) {
                URL.revokeObjectURL(previewIcon);
            }
        };
    }, [previewIcon]);

    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        void processFiles(Array.from(event.currentTarget.files ?? []));
    }

    function handleDragOver(event: DragEvent<HTMLButtonElement>) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setIsDragging(true);
    }

    function handleDragLeave(event: DragEvent<HTMLButtonElement>) {
        const nextTarget = event.relatedTarget;
        if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
        setIsDragging(false);
    }

    async function handleDrop(event: DragEvent<HTMLButtonElement>) {
        event.preventDefault();
        setIsDragging(false);
        setError(null);

        try {
            await processFiles(await getDroppedFiles(event.dataTransfer.items));
        } catch (dropError) {
            setError(dropError instanceof Error ? dropError.message : "Could not read dropped folder");
        }
    }

    async function handleInstall() {
        try {
            await installPluginFiles(files);
            onClose();
        } catch (installError) {
            setError(installError instanceof Error ? installError.message : "Could not install plugin pack");
        }
    }

    async function processFiles(nextFiles: File[]) {
        setFiles(nextFiles);
        setPlugin(null);
        setPreviewIcon(null);
        setError(null);

        try {
            const { manifest, iconUrl } = await readPluginManifest(nextFiles);

            setPlugin(manifest);
            setPreviewIcon(iconUrl);
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Could not read plugin manifest"
            );
        }
    }

    const folderName = files[0]?.webkitRelativePath.split("/")[0] ?? files[0]?.name;

    return (<>
        <p className="text-label search-details-name">Add a plugin</p>

        <button
            className="btn ibtn small plain search-close-btn"
            onClick={onClose}
            aria-label="Close plugin upload panel"
        >
            <i className="icon">close</i>
        </button>

        <div className="flex flex-col gap-[1em] mt-2">
            <div className="flex flex-col gap-2">
                <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                    multiple
                    {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
                />
                <button
                    type="button"
                    className={`dropzone flex justify-center *:${isDragging ? "dragging" : ""}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    aria-label="Choose a plugin file or drop it here"
                >
                    <div className="flex flex-col justify-center gap-[1em]">
                    {plugin ? (
                        <div className="plugin-card flex flex-col gap-[1em] select-none pointer-events-none text-left">
                            <div className="flex gap-[1em]">
                                <div>
                                    <PluginIcon
                                        className="plugin-icon object-contain"
                                        src={previewIcon ?? ""}
                                        alt={`${plugin.name} icon`}
                                    />
                                </div>
                                <div className="min-w-0">
                                    <h3>{plugin.name}</h3>
                                    <p className="text-[rgb(var(--md-color-primary))] text-sm">{plugin.version} | {plugin.publisher.username}</p>
                                    <p className="plugin-description">{plugin.description}</p>
                                </div>
                            </div>
                            
                            {updateAvailable && remotePlugin &&
                                <p className="generic-label update">
                                    <i className="icon">upgrade</i>
                                    Update available: {plugin.version}
                                    <i className="icon">arrow_right_alt</i>
                                    {remotePlugin.version}
                                </p>
                            }

                            {localNewer && remotePlugin &&
                                <div className="generic-label warning">
                                    <i className="icon">warning</i>
                                    This plugin is newer than GitHub's version ({remotePlugin.version})!
                                </div>
                            }

                            {plugin_status === "older"
                                ? (
                                    <div className="generic-label warning">
                                        <i className="icon">warning</i>This plugin is for an older version
                                    </div>
                                ) : plugin_status === "newer"
                                ? (
                                    <div className="generic-label warning">
                                        <i className="icon">warning</i>This plugin has a higher plugin format
                                    </div>
                                ) : null
                            }
                        </div>
                    ) : folderName
                    ? folderName
                    : <>
                        <i className="icon">upload</i>
                        <span>Upload Folder</span>
                    </>}
                    </div>
                </button>
                {error && <p className="text-sm text-[rgb(var(--md-color-error))]">{error}</p>}
            </div>

            <div className="btn-group">
                <button
                    type="button"
                    className={`btn small primary w-full! justify-center! ${files.length === 0 || !plugin ? "disabled" : ""}`}
                    disabled={files.length === 0 || !plugin}
                    onClick={handleInstall}
                >
                    <i className="icon">download</i>Install
                </button>
            </div>
        </div>
    </>);
}

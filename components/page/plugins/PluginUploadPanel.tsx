"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { usePluginStore } from "./PluginProvider";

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

export default function PluginUploadPanel({ onClose }: PluginUploadPanelProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { installPluginFiles } = usePluginStore();
    const [files, setFiles] = useState<File[]>([]);
    const [description, setDescription] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        setFiles(Array.from(event.currentTarget.files ?? []));
        setError(null);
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
            setFiles(await getDroppedFiles(event.dataTransfer.items));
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
                    className={`dropzone ${isDragging ? "dragging" : ""}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    aria-label="Choose a plugin file or drop it here"
                >
                    <i className="icon">upload</i>
                    <span>{folderName ?? "Upload folder"}</span>
                </button>
                {error && <p className="text-sm text-[rgb(var(--md-color-error))]">{error}</p>}
            </div>

            <label className="text-field bg-[rgb(var(--md-color-surface-container-high))]!">
                <span className="text-field-label">Description</span>
                <textarea
                    placeholder=" "
                    rows={4}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                />
            </label>

            <div className="btn-group">
                <button type="button" className="btn small primary" disabled>
                    <i className="icon">publish</i>Publish
                </button>

                <button
                    type="button"
                    className="btn small secondary-container"
                    disabled={files.length === 0}
                    onClick={handleInstall}
                >
                    <i className="icon">download</i>Install
                </button>
            </div>
        </div>
    </>);
}

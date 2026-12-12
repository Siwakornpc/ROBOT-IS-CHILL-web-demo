"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";

type PluginUploadPanelProps = {
    onClose: () => void;
};

export default function PluginUploadPanel({ onClose }: PluginUploadPanelProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [description, setDescription] = useState("");
    const [isDragging, setIsDragging] = useState(false);

    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        setFile(event.currentTarget.files?.[0] ?? null);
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

    function handleDrop(event: DragEvent<HTMLButtonElement>) {
        event.preventDefault();
        setIsDragging(false);
        setFile(event.dataTransfer.files[0] ?? null);
    }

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
            <div className="flex flex-col gap-[8px]">
                <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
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
                    <span>{file?.name ?? "Upload file"}</span>
                </button>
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
                <button type="button" className={`btn small primary ${file?.name !?? "disabled"}`}>
                    <i className="icon">publish</i>Publish
                </button>

                <button type="button" className={`btn small secondary-container ${file?.name !?? "disabled"}`}>
                    <i className="icon">download</i>Install
                </button>
            </div>
        </div>
    </>);
}

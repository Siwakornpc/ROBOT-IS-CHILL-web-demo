import { useState, useEffect } from "react";
import { DiscordMarkdown } from "@/components/DiscordMarkdown";
import MenuSelect from "@/components/md3/MenuSelect";

function getPageTitle(file: string) {
    const title = file.replace(/\.[^.]+$/, "");
    const separator = title.indexOf(" - ");

    return separator === -1 ? title : title.slice(separator + 3);
}

export default function Body() {
    const [files, setFiles] = useState<string[] | null>(null);
    const [fileText, setFileText] = useState<string | null>(null);
    const [selectedFile, setSelectedFile] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const docsPath = 'docs';
    const [initialized, setInitialized] = useState(false);
    const selectedIndex = files?.indexOf(selectedFile ?? "") ?? -1;
    const previousFile = selectedIndex > 0 ? files?.[selectedIndex - 1] : undefined;
    const nextFile = files && selectedIndex >= 0 && selectedIndex < files.length - 1
        ? files[selectedIndex + 1]
        : undefined;

    async function read(file: string) {
        setError(null);
        setFileText(null);

        try {
            const response = await fetch(`/api/read-files?path=${encodeURIComponent(file)}`);

            if (!response.ok) {
                throw new Error('Could not read file');
            }

            setSelectedFile(file.split('/').pop() ?? file);
            setFileText(await response.text());
        } catch {
            setError('Could not read file');
        }
    }

    useEffect(() => {
        const url = new URL(window.location.href);
        const page = url.searchParams.get("page");

        console.log(page);

        fetch(`/api/read-files?path=${encodeURIComponent(docsPath)}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error('Could not list files');
                }
                return response.json();
            })
            .then(data => {
                setFiles(data.files);

                const selectedPage = page && data.files.includes(page)
                    ? page
                    : data.files[0];


                if (selectedPage) {
                    void read(`${docsPath}/${selectedPage}`);
                }

                setInitialized(true);
            })
            .catch(() => {
                setFiles([]);
                setInitialized(true);
            });
    }, []);

    useEffect(() => {
    if (!initialized) return;
        const url = new URL(window.location.href);

        if (selectedFile) {
            url.searchParams.set("page", selectedFile);
        } else {
            url.searchParams.delete("page");
        }

        window.history.replaceState({}, "", url.toString());
    }, [selectedFile, initialized]);

    return (
        <main className="flex w-full">
            {files !== null &&
                <div className="
                    bg-[rgb(var(--md-color-surface-container))] h-full
                    box-content ascroll-y w-[200px]
                    max-[700px]:hidden
                ">
                    <div className="flex flex-col">
                        {files.map(file => 
                            <button
                                key={file} 
                                type="button" 
                                onClick={() => selectedFile !== file ? void read(`${docsPath}/${file}`) : ""}
                                className={`tab vert ${selectedFile === file ? "selected" : ""}`}
                            >{file.slice(0, -3)}
                            </button>
                        )}
                    </div>
                </div>
            }
            <main className="flex flex-col flex-1 min-w-0 ascroll-y docs-page">
                <div className="mt-[8px] min-[700px]:hidden sticky top-2 z-490000 flex w-full justify-center">
                    {files !== null && (<>
                        <style>
                            {`.menu { width: calc(100% - 24px);  left: 12px !important;}`}
                        </style>
                        <MenuSelect
                            id="page-select"
                            title="Pages"
                            value={selectedFile ?? ""}
                            options={
                                (files ?? []).map(file => ({
                                    value: file,
                                    label: file.slice(0, -3)
                                }))
                            }
                            onChange={(file) => void read(`${docsPath}/${file}`)}
                            style={{width: 'stretch', boxShadow: 'var(--elevation-3)'}}
                            placement="bottom-center"
                        />
                    </>)}
                </div>
                <div className="main-body">
                    {error !== null && <p role="alert">{error}</p>}
                    {selectedFile !== null && (<>
                        <h1 className="text-label font-bold">{getPageTitle(selectedFile)}</h1>
                        <hr/>
                    </>)}
                    {fileText !== null && <DiscordMarkdown>{fileText}</DiscordMarkdown>}
                </div>
                <div className="grid min-[500px]:grid-cols-2 gap-[8px] mt-[64px] mb-[12px]">
                    {previousFile ?
                        <button
                            type="button"
                            onClick={() => previousFile && void read(`${docsPath}/${previousFile}`)}
                            className="change-page-btn"
                        >
                            <span className="flex gap-[4px] variant-text"><i className="icon">arrow_left_alt</i> Previous</span>
                            <h2 className="m-0!">{getPageTitle(previousFile)}</h2>
                        </button>
                        : <div />
                    }
                    {nextFile &&
                        <button
                            type="button"
                            onClick={() => nextFile && void read(`${docsPath}/${nextFile}`)}
                            className="change-page-btn"
                        >
                            <span className="flex gap-[4px] variant-text">Up next <i className="icon">arrow_right_alt</i></span>
                            <h2 className="m-0!">{getPageTitle(nextFile)}</h2>
                        </button>
                    }
                </div>
            </main>
        </main>
    );
}
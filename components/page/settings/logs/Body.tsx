
"use client";

import { useEffect, useState } from "react";
import { DiscordMarkdown } from "../../../DiscordMarkdown";
import LoadingIndicator from "@/components/md3/LoadingIndicator";
import { HoverTooltip } from "@/components/md3/hoverTooltip";

type Commit = {
    sha: string;
    commit: {
        message: string;
        author: {
            name: string;
        } | null;
    };
    author: {
        login: string;
        avatar_url: string;
        html_url: string;
    } | null;
    html_url: string;
};

type CommitWithVersion = Commit & {
    version: string;
    isConflict?: boolean;
    conflictReason?: string;
};

type VersionGroup = {
    version: string;
    commits: {
        message: string;
        description?: string;
        sha: string;
        url: string;
        author: {
            name: string;
            avatar: string | null;
            url: string | null;
        };
        isVersionConflict?: boolean;
        conflictReason?: string;
    }[];
    description?: string;
};

type VersionInfo = {
    description?: string;
    image?: string;
};

const API = "https://api.github.com/repos/Siwakornpc/ROBOT-IS-CHILL-web-demo";
const SETTINGS_FILE = "components/page/settings/Body.tsx";
const START_COMMIT = "32d30b91624fab5206c908db3bbcd9950d7eba12";

async function getVersion(sha: string): Promise<string> {
    const url = `https://raw.githubusercontent.com/Siwakornpc/ROBOT-IS-CHILL-web-demo/${sha}/${SETTINGS_FILE}`;
    const res = await fetch(url);

    if (!res.ok) {
        throw new Error(`Could not retrieve settings at ${sha}`);
    }

    const source = await res.text();
    const match = source.match(/(?:Version\s*:?\s*|v)(\d+(?:\.\d+)*(?:[a-zA-Z]\w*)*)/i);

    return match ? `v${match[1]}` : "Unknown";
}

function resolveUnknownVersions(
    commits: CommitWithVersion[]
): CommitWithVersion[] {
    const chronological = [...commits].reverse();

    let previousVersion = "Unknown";

    const resolved = chronological.map((commit) => {
        let version = commit.version;

        if (version === "Unknown") {
            version = previousVersion;
        }

        previousVersion = version;

        return {
            ...commit,
            version,
        };
    });

    return resolved.reverse();
}

export function compareVersions(a: string, b: string): number {
    const parse = (version: string) =>
        version
            .replace(/^v\.?/, "")
            .split(".")
            .map((part) => {
                const match = part.match(/^(\d+)(.*)$/);

                return {
                    number: match ? Number(match[1]) : 0,
                    suffix: match?.[2] ?? "",
                };
            });

    const av = parse(a);
    const bv = parse(b);

    const length = Math.max(av.length, bv.length);

    for (let i = 0; i < length; i++) {
        const x = av[i] ?? { number: 0, suffix: "" };
        const y = bv[i] ?? { number: 0, suffix: "" };

        if (x.number !== y.number) {
            return x.number - y.number;
        }

        if (x.suffix !== y.suffix) {
            if (!x.suffix) return -1;
            if (!y.suffix) return 1;

            return x.suffix.localeCompare(y.suffix);
        }
    }

    return 0;
}

async function fetchAllCommits(): Promise<Commit[]> {
    const allCommits: Commit[] = [];
    let foundStart = false;

    for (let page = 1; ; page++) {
        const res = await fetch(
            `${API}/commits?per_page=100&page=${page}`
        );

        if (!res.ok) throw new Error("Failed to fetch commits");
        const data: Commit[] = await res.json();
    
        for (const commit of data) {
            allCommits.push(commit);

            if (commit.sha.startsWith(START_COMMIT)) {
                foundStart = true;
                break;
            }
        }
        if (foundStart || data.length < 100) break;
    }

    if (!foundStart) {
        throw new Error(`Starting commit ${START_COMMIT} was not found.`);
    }
    return allCommits;
}

async function fetchVersionGroups() {
    const commits = await fetchAllCommits();

    const commitsWithVersions: CommitWithVersion[] = await Promise.all(
        commits.map(async (commit) => {
            let version = "Unknown";

            try {
                version = await getVersion(commit.sha);
            } catch {
                // leave it as unknown for now
            }

            return {
                ...commit,
                version,
            };
        })
    );

    const resolvedCommits = resolveUnknownVersions(commitsWithVersions);

    for (let i = 0; i < resolvedCommits.length - 1; i++) {
        const current = resolvedCommits[i];
        const next = resolvedCommits[i + 1];

        if (compareVersions(next.version, current.version) > 0) {
            current.isConflict = true;
            current.conflictReason = `[[lc:${current.sha}]] (${current.version}) was committed after [[lc:${next.sha}]] (${next.version}).`;
        }
    }
    const groups = new Map<string, VersionGroup>();

    for (let i = 0; i < resolvedCommits.length; i++) {
        const commit = resolvedCommits[i];
        const [message, ...description] = commit.commit.message.split("\n");

        const commitInfo = {
            message,
            description: description.join("\n").trim() || undefined,
            sha: commit.sha,
            url: commit.html_url,
            author: {
                name: commit.author?.login ?? commit.commit.author?.name ?? "Unknown",
                avatar: commit.author?.avatar_url ?? null,
                url: commit.author?.html_url ?? null,
            },
            isVersionConflict: commit.isConflict ?? false,
            conflictReason: commit.conflictReason,
        };

        const existing = groups.get(commit.version);

        if (existing) {
            existing.commits.push(commitInfo);
        } else {
            groups.set(commit.version, {
                version: commit.version,
                commits: [commitInfo],
                ...getVersionInfo(commit.version),
            });
        }
    }

    return Array.from(groups.values());
}

/*
    Moved this to the bottom before the default export:
    VERSION DESCRIPTION(S):
*/

function getVersionInfo(version: string): VersionInfo {
    const info: Record<string, VersionInfo> = {
        "v0.124.8": {
            description: "Added Logs.",
        },
        "v0.124.10": {
            description:
`- Updated Logs UI
- Updated the handling on title name when a different font affects the width of the element.`,
        },
        "v0.124.14": {
            description:
`- Added the "Scroll To Selected" in MenuSelect.
- Changed to Shape morphing in Version; Material Design Shapes.`,
        },
        "v0.124.19": {
            description:
`Added Hover Tooltip Generic & Handle Version Conflics in logs.`,
        },
        "v0.125.2": {
            description:
`- Added Plugins (WIP)
- extra stuffs`,
        },
        "v0.127.4": {
            description:
`- Working Version of Plugins:
- - Added a check for if the plugin format is older or newer.
- - Added \`plugin.loadCSS(path)\` to load CSS files
- Plugin Format is 2. 
- `,
        },
        "v0.150": {
            description:
`- Full Babalang Support:
- - Babalang Worker WASM init
- - Babalang Highlight Support
- - Happy early new year!`,
        },
    };

    return info[version] ?? {};
}

export default function Body() {
    const [groups, setGroups] = useState<VersionGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [showLoading, setShowLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchVersionGroups()
            .then(setGroups)
            .catch((err) => {
                console.error(err);
                setError("Failed to load commit history.");
            })
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        if (loading) return;

        const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
        const timeoutId = window.setTimeout(() => setShowLoading(false), delay);

        return () => window.clearTimeout(timeoutId);
    }, [loading]);

    return (
        <main className="ascroll-y w-full">
            <style>
{`
hr:not(:first-child, :nth-child(2)) {
    margin-top: 0.75rem;
}
`}
            </style>
            <div className="main-body">
                <h1 className="text-label font-bold">Logs</h1>

                {showLoading ?
                    <div
                        className={`logs-loading${loading ? "" : " logs-loading-exiting"}`}
                        aria-hidden={!loading}
                    >
                        <LoadingIndicator />
                        <h3>Loading commits...</h3>
                    </div>
                : error ?
                    <p className="error">{error}</p>
                : groups.map((group, index) => (
                    <section key={`${group.version}-${index}`}>
                        <h2 className="text-label font-bold">{group.version}</h2>
                        {group.description && <DiscordMarkdown className="p-[8px]">{group.description}</DiscordMarkdown>}
                        <div className="flex flex-col gap-[2px]">
                            {group.commits.map((commit) => (
                                <div key={commit.sha} className="commit-row-group">
                                    <div className="flex gap-[8px] items-center">
                                        <a
                                            href={commit.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="commit-label"
                                        ><i className="icon">commit</i><span>{commit.sha.slice(0, 7)}</span></a>
                                    
                                        <div className="flex items-center gap-1.5">
                                            {commit.author.avatar && 
                                                <img
                                                    src={commit.author.avatar}
                                                    alt=""
                                                    className="size-4 rounded-full"
                                                />
                                            }
                                            {commit.author.url ?
                                                <a
                                                    href={commit.author.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="committer"
                                                >{commit.author.name}</a>
                                                : <span className="committer">{commit.author.name}</span>
                                            }
                                        </div>
                                        {commit.isVersionConflict &&
                                            <div className="flex gap-1">
                                                <HoverTooltip content={
                                                    commit.conflictReason
                                                    ? <div className="flex flex-wrap gap-[0.25em] items-center">
                                                        {commit.conflictReason.split(/(\[\[lc:.*?\]\])/g).map((part, index) => {
                                                            const match = part.match(/^\[\[lc:(.*?)\]\]$/);
                                                            return match
                                                                ? <a
                                                                    href={`https://github.com/Siwakornpc/ROBOT-IS-CHILL-web-demo/commit/${match[1].slice(0, 7)}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="commit-label"
                                                                    key={index}
                                                                ><i className="icon">commit</i><span>{match[1].slice(0, 7)}</span>
                                                                </a>
                                                                : part;
                                                        })}
                                                    </div>
                                                    : "Unknown conflict reason."
                                                }>
                                                    <span className="generic-label warning"><i className="icon">warning</i></span>
                                                </HoverTooltip>
                                            </div>
                                        }
                                    </div>

                                    <div className="flex flex-col min-w-0 flex-1 mx-[1rem]">
                                        <span className="text-[var(--variant)]">{commit.message}</span>
                                        <span>{commit.description && <DiscordMarkdown>{commit.description}</DiscordMarkdown>}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <hr />
                    </section>
                ))}
            </div>
        </main>
    );
}


"use client";

import { useEffect, useState } from "react";
import { DiscordMarkdown } from "../../../DiscordMarkdown";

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
    const match = source.match(/(?:Version\s*:?\s*|v)([\d\.]+(?:[\w_]+)?)/)

    return match ? `v${match[1]}` : "Unknown";
}

function resolveUnknownVersions(
    commits: CommitWithVersion[]
): CommitWithVersion[] {
    const chronological = [...commits].reverse();

    let previousVersion = "Unknown";

    const resolved = chronological.map((commit) => {
        const version = commit.version === "Unknown"
            ? previousVersion
            : commit.version;

        previousVersion = version;

        return {
            ...commit,
            version,
        };
    });

    return resolved.reverse();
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
    const groups: VersionGroup[] = [];

    for (const commit of resolvedCommits) {
        const lastGroup = groups[groups.length - 1];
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
        };

        if (lastGroup && lastGroup.version === commit.version) {
            lastGroup.commits.push(commitInfo);
        } else {
            const info = getVersionInfo(commit.version);

            groups.push({
                version: commit.version,
                commits: [commitInfo],
                ...info,
            });
        }
    }

    return groups;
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
    };

    return info[version] ?? {};
}

export default function Body() {
    const [groups, setGroups] = useState<VersionGroup[]>([]);
    const [loading, setLoading] = useState(true);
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
                <h2 className="text-label font-bold">Logs</h2>
                <hr />

                {loading ? (
                    <p>Loading commits...</p>
                ) : error ? (
                    <p>{error}</p>
                ) : (
                    groups.map((group, index) => (
                        <section key={`${group.version}-${index}`}>
                            <h3 className="text-label font-bold">
                                {group.version}
                            </h3>
                            {group.description && (
                                <div className="p-[8px]">
                                    <DiscordMarkdown>
                                        {group.description}
                                    </DiscordMarkdown>
                                </div>
                            )}
                            <div className="flex flex-col gap-[4px]">
                                {group.commits.map((commit) => (
                                    <div key={commit.sha} className="commit-row-group">
                                        <div className="flex gap-[8px] items-center">
                                            <a
                                                href={commit.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="commit-label"
                                            >
                                                Commit {commit.sha.slice(0, 7)}
                                            </a>
                                        
                                            <div className="flex items-center gap-1.5">
                                                {commit.author.avatar && (
                                                    <img
                                                        src={commit.author.avatar}
                                                        alt=""
                                                        className="w-4 h-4 rounded-full"
                                                    />
                                                )}
                                                {commit.author.url ? (
                                                    <a
                                                        href={commit.author.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="commit-committer"
                                                    >
                                                        {commit.author.name}
                                                    </a>
                                                ) : (
                                                    <span className="commit-committer">
                                                        {commit.author.name}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-col min-w-0 flex-1">
                                            <span className="text-[var(--variant)] ml-[1rem]">
                                                {commit.message}
                                            </span>

                                            {commit.description && (<>
                                                <hr className="mt-[8px] mb-[8px]" />
                                                <span className="text-[rgb(var(--md-color-primary))] text-sm ml-[1rem]">
                                                    
                                                        <DiscordMarkdown>
                                                            {commit.description}
                                                        </DiscordMarkdown>
                                                </span>
                                            </>)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <hr />
                        </section>
                    ))
                )}
            </div>
        </main>
    );
}

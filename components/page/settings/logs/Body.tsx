
"use client";

import { useEffect, useState } from "react";
import { DiscordMarkdown } from "../../../DiscordMarkdown";

type Commit = {
    sha: string;
    commit: {
        message: string;
    };
};

type CommitWithVersion = Commit & {
    version: string;
};

type VersionGroup = {
    version: string;
    commits: {
        message: string;
        sha: string;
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
    const match =
        source.match(/>(v\d+\.\d+\.\d+)<\/div>\s*\{\s*\/\*\s*Version\s*\*\/\s*\}/)
        ?? source.match(/Version:\s*v?(\d+\.\d+\.\d+)/);

    return match
        ? `v${match[1].replace(/^v/, "")}`
        : "Unknown";
}

function resolveUnknownVersions(
    commits: CommitWithVersion[]
): CommitWithVersion[] {
    // oldest -> newest
    const chronological = [...commits].reverse();

    let previousVersion = "Unknown";

    for (const commit of chronological) {
        if (commit.version === "Unknown") {
            commit.version = previousVersion;
        } else {
            previousVersion = commit.version;
        }
    }

    // newest -> oldest
    return chronological.reverse();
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

function getVersionInfo(version: string): VersionInfo {
    const info: Record<string, VersionInfo> = {
        "v0.124.8": {
            description: "Added Logs.",
        },
    };

    return info[version] ?? {};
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

        const commitInfo = {
            message: commit.commit.message,
            sha: commit.sha,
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
                            <div className="flex flex-col gap-2">
                                {group.description && (
                                    <DiscordMarkdown>
                                        {group.description}
                                    </DiscordMarkdown>
                                )}
                                {group.commits.map((commit) => (
                                    <div key={commit.sha} className="flex gap-[8px]">
                                        <a
                                            href={`https://github.com/Siwakornpc/ROBOT-IS-CHILL-web-demo/commit/${commit.sha}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-[rgb(var(--md-color-surface-variant))] hover:underline hover:text-[var(--variant)] w-[106px] min-w-[106px] bg-[rgb(var(--md-color-surface-container-low))] hover:bg-[rgb(var(--md-color-surface-container))] rounded-[8px] flex items-center justify-center"
                                        >
                                            Commit {commit.sha.slice(0, 7)}
                                        </a>
                                        <span className="text-[var(--variant)] text-sm">
                                            {commit.message
                                                .split("\n")
                                                .map((line) => `${line}`)
                                                .join("\n")
                                            }
                                        </span>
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

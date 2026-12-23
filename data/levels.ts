import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

async function listLevelFiles(): Promise<Map<string, string[]>> {
    const dir = await mkdtemp(join(tmpdir(), "levels-"));

    try {
        await run("git", ["clone", "--depth=1", "--filter=blob:none", "--no-checkout",
            "https://github.com/Siwakornpc/robot-is-chill-browser-compatible.git", dir]);

        const { stdout } = await run(
            "git", ["-C", dir, "ls-tree", "-r", "-z", "--name-only", "HEAD", "data/levels"],
            { maxBuffer: 10 * 1024 * 1024 }
        );

        const worlds = new Map<string, string[]>();

        for (const path of stdout.split("\0")) {
            const [, , world, filename] = path.split("/");
            if (!filename?.endsWith(".ld")) continue;

            worlds.set(world, [...(worlds.get(world) ?? []), filename]);
        }

        return worlds;
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

const LEVELS_RAW = "https://raw.githubusercontent.com/Siwakornpc/robot-is-chill-browser-compatible/main/data/levels";

const GIFS_RAW = "https://raw.githubusercontent.com/Siwakornpc/robot-is-chill-browser-compatible/main/target/renders";

type LevelFile = {
    id: string;
    name: string;
    source: string;
    render: string;
};

export type Level = {
    name: string;
    source: string;
    levelid: string;
    render: string;
};

export type LevelRecord = Record<string, Level>;

function extractLevelName(content: string): string {
    const general = content.match(/\[general\]([\s\S]*?)(?=\n\[|$)/i);

    if (!general) return "Unknown";

    const name = general[1].match(/^\s*name\s*=\s*(.*)$/im);

    return name?.[1].trim() || "Unknown";
}

export async function loadWorldLevels(world: string, filenames: string[]): Promise<LevelFile[]> {
    const results = await Promise.all(
        filenames.map(async filename => {
            try {
                const id = filename.replace(/\.ld$/i, "");
                const ld_url = `${LEVELS_RAW}/${encodeURIComponent(world)}/${encodeURIComponent(filename)}`;
                const render_url = `${GIFS_RAW}/${encodeURIComponent(world)}/${encodeURIComponent(id)}.gif`;

                const ldResponse = await fetch(ld_url);

                if (!ldResponse.ok) throw new Error(`Failed to fetch .ld: ${ldResponse.status}`);

                const content = await ldResponse.text();

                return {
                    id,
                    name: extractLevelName(content),
                    source: `${world}`,
                    render: render_url,
                };
            } catch (error) {
                console.error(`Failed to load level: ${world}/${filename}`, error);
                return null;
            }
        })
    );

    return results.filter(
        (level): level is LevelFile => level !== null
    );
}

async function fetchLevels(): Promise<LevelRecord> {
    const worlds = await listLevelFiles();
    const levels: LevelRecord = {};

    for (const [world, filenames] of worlds) {
        const files = await loadWorldLevels(world, filenames);

        for (const file of files) {
            const key = `${world}:${file.id}`;

            levels[key] = {
                name: file.name,
                source: file.source,
                levelid: file.id,
                render: file.render,
            };
        }
    }

    return levels;
}

const globalCache = globalThis as typeof globalThis & {
    levelsPromise?: Promise<LevelRecord>;
};

export function loadLevels(): Promise<LevelRecord> {
    globalCache.levelsPromise ??= fetchLevels().catch((error) => {
        globalCache.levelsPromise = undefined; // allow a retry
        throw error;
    });

    return globalCache.levelsPromise;
}
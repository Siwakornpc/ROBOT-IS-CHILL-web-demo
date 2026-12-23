const LEVELS_PAGE = "https://github.com/Siwakornpc/robot-is-chill-browser-compatible/tree/main/world";

const GIFS_PAGE = "https://github.com/Siwakornpc/robot-is-chill-browser-compatible/tree/main/target/renders";

const LEVELS_RAW = "https://raw.githubusercontent.com/Siwakornpc/robot-is-chill-browser-compatible/main/world";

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
    render: string;
};

export type LevelRecord = Record<string, Level>;

async function loadWorldNames(): Promise<string[]> {
    const response = await fetch(LEVELS_PAGE);
    
    if (!response.ok) throw new Error(`Failed to load worlds: ${response.status}`);

    const html = await response.text();

    const folders = [...html.matchAll(/href="\/Siwakornpc\/robot-is-chill-browser-compatible\/tree\/main\/world\/([^"]+)"/gi)];

    return [...new Set(folders.map(match => decodeURIComponent(match[1])))];
}

function extractLevelName(content: string): string {
    const general = content.match(/\[general\]([\s\S]*?)(?=\n\[|$)/i);

    if (!general) return "Unknown";

    const name = general[1].match(/^\s*name\s*=\s*(.*)$/im);

    return name?.[1].trim() || "Unknown";
}

export async function loadWorldLevels(
    world: string
): Promise<LevelFile[]> {
    const url = `${LEVELS_PAGE}/${encodeURIComponent(world)}`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Failed to load world "${world}": ${response.status}`);
    }

    const html = await response.text();

    const files = [
        ...html.matchAll(
            /href="\/Siwakornpc\/robot-is-chill-browser-compatible\/blob\/main\/world\/[^"]+\/([^"]+\.ld)"/gi
        ),
    ];

    const uniqueNames = new Set(
        files.map(match => match[1])
    );

    const results = await Promise.all(
        [...uniqueNames].map(async filename => {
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
                    source: `${world}/${id}`,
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

export async function loadLevels(): Promise<LevelRecord> {
    const worlds = await loadWorldNames();
    const levels: LevelRecord = {};

    for (const world of worlds) {
        const files = await loadWorldLevels(world);

        for (const file of files) {
            const key = `${world}:${file.id}`;

            levels[key] = {
                name: file.name,
                source: file.source,
                render: file.render,
            };
        }
    }

    return levels;
}
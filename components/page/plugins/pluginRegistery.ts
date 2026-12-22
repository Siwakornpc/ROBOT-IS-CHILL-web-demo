const REPO = "Siwakornpc/ric-web-demo-plugins";
const BRANCH = "main";

const TREE_URL = `https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`;
const rawUrl = (path: string) =>
    `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path.split("/").map(encodeURIComponent).join("/")}`;

export type RemotePlugin = {
    id: string;
    name: string;
    version: string;
    plugin_format: number;
    supported_formats?: [number, number];
    iconUrl: string;
    description: string;
    folder: string;
    paths: string[];
    settings?: string;
    publisher: {
        id: string;         // user id
        username: string;   // username for display, even if the name is changed, the id is not
    }
};

type CachedRegistry = {
    savedAt: number;
    plugins: RemotePlugin[];
};

const REGISTRY_CACHE_KEY = "ric.pluginRegistry.v1";
const REGISTRY_CACHE_MAX_AGE = 5 * 60 * 1000;
const REGISTRY_CACHE_STALE_AGE = 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRemotePlugin(value: unknown): value is RemotePlugin {
    if (!isRecord(value) || !isRecord(value.publisher)) return false;

    return typeof value.id === "string" &&
        typeof value.name === "string" &&
        typeof value.version === "string" &&
        typeof value.plugin_format === "number" &&
        Number.isFinite(value.plugin_format) &&
        (value.supported_formats === undefined ||
            (Array.isArray(value.supported_formats) &&
                value.supported_formats.length === 2 &&
                value.supported_formats.every(format =>
                    typeof format === "number" && Number.isFinite(format)
                ))) &&
        typeof value.iconUrl === "string" &&
        typeof value.description === "string" &&
        typeof value.folder === "string" &&
        Array.isArray(value.paths) &&
        value.paths.every(path => typeof path === "string") &&
        (value.settings === undefined || typeof value.settings === "string") &&
        typeof value.publisher.id === "string" &&
        typeof value.publisher.username === "string";
}

function readCachedRegistry(): CachedRegistry | null {
    if (typeof window === "undefined") return null;

    try {
        const stored = window.localStorage.getItem(REGISTRY_CACHE_KEY);
        if (!stored) return null;

        const value: unknown = JSON.parse(stored);
        if (
            !isRecord(value) ||
            typeof value.savedAt !== "number" ||
            !Number.isFinite(value.savedAt) ||
            !Array.isArray(value.plugins) ||
            !value.plugins.every(isRemotePlugin)
        ) {
            console.warn("Ignoring an invalid cached plugin registry.");
            return null;
        }

        return { savedAt: value.savedAt, plugins: value.plugins };
    } catch (error) {
        console.warn("Could not read the cached plugin registry.", error);
        return null;
    }
}

function writeCachedRegistry(plugins: RemotePlugin[]) {
    if (typeof window === "undefined") return;

    try {
        window.localStorage.setItem(
            REGISTRY_CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), plugins })
        );
    } catch (error) {
        console.warn("Could not cache the plugin registry.", error);
    }
}

async function request(url: string) {
    const response = await fetch(url);
    if (!response.ok) {
        if (
            response.status === 403 &&
            response.headers.get("X-RateLimit-Remaining") === "0"
        ) {
            const resetAt = Number(response.headers.get("X-RateLimit-Reset"));
            const retryTime = Number.isFinite(resetAt) && resetAt > 0
                ? new Date(resetAt * 1000).toLocaleTimeString()
                : "later";
            throw new Error(`GitHub API rate limit exceeded. Try again after ${retryTime}.`);
        }
        throw new Error(`Request failed (${response.status}): ${url}`);
    }
    return response;
}

async function load(): Promise<RemotePlugin[]> {
    const { tree } = await (await request(TREE_URL)).json() as { tree: { path: string; type: string }[] };
    const files = tree.filter(item => item.type === "blob").map(item => item.path);
    const manifests = files.filter(path => /^plugins\/[^/]+\/pack\.json$/.test(path));

    const results = await Promise.allSettled(manifests.map(async manifest => {
        const folder = manifest.slice(0, -"pack.json".length);
        const pack = await (await request(rawUrl(manifest))).json();
        
        if (typeof pack.id !== "string" || typeof pack.name !== "string" || typeof pack.icon !== "string") {
            throw new Error(`Invalid ${manifest}`);
        }

        return {
            id: pack.id,
            name: pack.name,
            version: String(pack.version ?? ""),
            plugin_format: Number(pack.plugin_format),
            supported_formats: Array.isArray(pack.supported_formats)
                ? pack.supported_formats.map(Number) as [number, number]
                : undefined,
            iconUrl: rawUrl(folder + pack.icon.replace(/^\.\//, "")),
            description: String(pack.description ?? ""),
            settings: typeof pack.settings === "string" ? pack.settings : undefined,
            folder,
            paths: files.filter(path => path.startsWith(folder)),
            publisher: {
                id: String(pack.publisher.id ?? ""),
                username: pack.publisher.username,
            },
        };
    }));

    // handle when one broken plugin, it shouldn't hide the others
    return results.flatMap(result => {
        if (result.status === "fulfilled") return [result.value];
        console.warn(result.reason);
        return [];
    });
}

let cache: Promise<RemotePlugin[]> | null = null;

export function loadRemotePlugins() {
    cache ??= (async () => {
        const cached = readCachedRegistry();
        const cacheAge = cached ? Date.now() - cached.savedAt : Number.POSITIVE_INFINITY;

        if (cached && cacheAge >= 0 && cacheAge <= REGISTRY_CACHE_MAX_AGE) {
            return cached.plugins;
        }

        try {
            const plugins = await load();
            writeCachedRegistry(plugins);
            return plugins;
        } catch (error) {
            if (cached && cacheAge >= 0 && cacheAge <= REGISTRY_CACHE_STALE_AGE) {
                console.warn("Plugin registry refresh failed; using the last successful catalog.", error);
                return cached.plugins;
            }
            throw error;
        }
    })().catch(error => {
        cache = null; // allow retrying
        throw error;
    });
    return cache;
}

const IMAGE_TYPES: Record<string, string> = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
    gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
};

// downloads the plugin as File[] so the normall installer can handle it
export function downloadPlugin(plugin: RemotePlugin) {
    const folderName = plugin.folder.split("/").at(-2);

    return Promise.all(plugin.paths.map(async path => {
        const blob = await (await request(rawUrl(path))).blob();
        const relative = path.slice(plugin.folder.length);
        const extension = relative.split(".").pop()!.toLowerCase();

        const file = new File(
            [blob],
            relative.split("/").pop()!,
            { type: IMAGE_TYPES[extension] ?? "" }
        );

        Object.defineProperty(
            file,
            "webkitRelativePath",
            { value: `${folderName}/${relative}` }
        );
        return file;
    }));
}
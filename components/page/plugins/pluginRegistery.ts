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

async function request(url: string) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Request failed (${response.status}): ${url}`);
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
    cache ??= load().catch(error => {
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
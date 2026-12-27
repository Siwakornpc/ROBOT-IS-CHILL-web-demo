"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { type SearchMode } from "./SearchSelect";
import stdlib_macros from "./stdlib_macros";
import JSONbig from "json-bigint";
import applyOverflowFade from "@/components/OverflowFade";
import { loadUpstream, getOverlays, type Overlay } from "@/data/ric_metadata";
import { type Palette } from "@/data/palette_colors";
import { fetchDiscordUser } from "@/components/DiscordUser";
import { type DiscordUser as DiscordUserData } from "@/lib/discord-client";
import LoadingIndicator from "@/components/md3/LoadingIndicator";

const BATCH_SIZE = 32;
const IMAGE_SUCCESS_DELAY = 150;
const IMAGE_ERROR_DELAY = 2000;
const MAX_IMAGE_RETRIES = 4;

const { variants, flags } = await loadUpstream();
const overlays = getOverlays();

const endpoints: Partial<Record<SearchMode, string>> = {
    tiles: "tiles.json",
    macros: "macros.json",
    filters: "filters.json",
} as const;

export type TileRecord = {
    active_color: [number, number];
    inactive_color: [number | null, number | null];
    sprite: [string, string];
    tags: string[];
    tiling: string;
}
export type MacroRecord = {
    description: string;
    builtin: boolean;
    creator?: string;
    value?: string;
}
export type FilterRecord = {
    absolute: boolean;
    author: string;
    upload_time: number | null;
}
export type VariantRecord = {
    description: string;
    syntax?: string;
    applied: string;
}
export type FlagRecord = {
    syntax: string;
    description: string;
}
export type LevelRecord = {
    name: string;
    source: string;
    levelid: string;
    render: string;
    size: string;
}

export type SelectedTile = {
    name: string;
    tile: TileRecord;
}
export type SelectedMacro = {
    name: string;
    macro: MacroRecord;
}
export type SelectedFilter = {
    name: string;
    filter: FilterRecord;
}
export type SelectedPalette = {
    name: string;
    palette: Palette;
}
export type SelectedVariant = {
    name: string;
    variant: VariantRecord;
}
export type SelectedFlag = {
    name: string;
    flag: FlagRecord
}
export type SelectedOverlay = {
    name: string;
    overlay: Overlay;
}

export type SelectedLevel = {
    name: string;
    level: LevelRecord;
}

export type SelectedSearchResult =
    SelectedTile
    | SelectedMacro
    | SelectedFilter
    | SelectedVariant
    | SelectedFlag
    | SelectedPalette
    | SelectedOverlay
    | SelectedLevel;

const variantEntries: SearchEntry[] = Object.entries(variants);
const flagEntries: SearchEntry[] = Object.entries(flags);
const overlayEntries: SearchEntry[] = Object.entries(overlays);

type SearchEntry = [string, unknown];
type SearchResults = Record<string, unknown> | SearchEntry[];
type LoadedResults = {
    endpoint: string;
    data: SearchResults;
};

const cachedResults = new Map<string, SearchResults>();
const cachedPalettes = new Map<string, SearchResults>();
const cachedLevels = new Map<string, SearchResults>();

function isTileRecord(value: unknown): value is TileRecord {
    return typeof value === "object"
        && value !== null
        && "active_color" in value
        && "inactive_color" in value
        && "sprite" in value
        && "tags" in value
        && "tiling" in value;
}
function isMacroRecord(value: unknown): value is MacroRecord {
    return typeof value === "object"
        && value !== null
        && "description" in value
        && "builtin" in value;
}
function isFilterRecord(value: unknown): value is FilterRecord {
    return typeof value === "object"
        && value !== null
        && "absolute" in value
        && "author" in value
        && "upload_time" in value;
}

// Matches a typed filter value against a creator/author id, its resolved
// Discord username, or its resolved display name (case-insensitive
// substring). The raw id always stays matchable, so a direct id still works
// even once the username has resolved, and username/display name become
// matchable as soon as they resolve.
function matchesUserFilter(
    id: string,
    validValues: string[],
    resolvedUsers: Record<string, DiscordUserData | null>
): boolean {
    const user = resolvedUsers[id];

    return validValues.some((val) => {
        const query = val.toLowerCase();
        if (id.toLowerCase().includes(query)) return true;
        if (!user) return false;
        return user.username.toLowerCase().includes(query)
            || (user.display_name?.toLowerCase().includes(query) ?? false);
    });
}

function isVariantRecord(value: unknown): value is VariantRecord {
    return typeof value === "object"
        && value !== null
        && "description" in value
        && "applied" in value;
}
function isFlagRecord(value: unknown): value is FlagRecord {
    return typeof value === "object"
        && value !== null
        && "syntax" in value
        && "description" in value;
}

function isPaletteRecord(value: unknown): value is Palette {
    return typeof value === "object"
        && value !== null
        && "source" in value
        && "colors" in value;
}

function isOverlayRecord(value: unknown): value is Overlay {
    return typeof value === "object"
        && value !== null
        && "url" in value;
}

function isLevelRecord(value: unknown): value is LevelRecord {
    return typeof value === "object"
        && value !== null
        && "name" in value
        && "source" in value
        && "levelid" in value
        && "render" in value
}

export default function SearchResults({
    mode,
    onSelect,
    detailsName = null,
    searchQuery = "",
    filters = {},
    useRegex = false,
    onResultsChange,
}: {
    mode: SearchMode;
    onSelect: (selected: SelectedSearchResult) => void;
    detailsName?: string | null;
    searchQuery?: string;
    filters?: Record<string, string[]>;
    useRegex?: boolean;
    onResultsChange?: (results: SelectedSearchResult[]) => void;
}) {
    const gridRef = useRef<HTMLDivElement>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [loadedResults, setLoadedResults] = useState<LoadedResults | null>(null);
    const endpoint = endpoints[mode];
    const results = endpoint
        ? loadedResults?.endpoint === endpoint
            ? loadedResults.data
            : cachedResults.get(endpoint) ?? null
        : mode === "variants"
        ? variantEntries
        : mode === "flags"
        ? flagEntries
        : mode === "levels"
        ? cachedLevels.get("levels") ?? null
        : mode === "palettes"
        ? cachedPalettes.get("palettes") ?? null
        : mode === "overlays"
        ? overlayEntries
        : null;

    const loadMoreRef = useRef<HTMLDivElement>(null);
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
    const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());

    const [imageRetries, setImageRetries] = useState<Map<string, number>>(new Map());
    const [imageAttempt, setImageAttempt] = useState(0);
    const imageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const restoredDetailsRef = useRef<string | null>(null);

    // Images load one at a time (rather than all-at-once per batch) to avoid
    // hammering the API and tripping its rate limit. Keep settled names so
    // filtering does not replace already-loaded images with placeholders.
    const [settledImages, setSettledImages] = useState<Set<string>>(new Set());

    // Resolved Discord users (id -> user) for the "User" filter, which matches
    // on username / display name rather than the raw id stored on each entry.
    const [resolvedUsers, setResolvedUsers] = useState<Record<string, DiscordUserData | null>>({});

    function settleImage(name: string) {
        setSettledImages((settled) => {
            if (settled.has(name)) return settled;
            return new Set(settled).add(name);
        });
    }

    useEffect(() => {
        const grid = gridRef.current;
        if (!grid) return;

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setIsVisible(true);
                observer.disconnect();
            }
        });

        observer.observe(grid);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const currentEndpoint = endpoint;
        if (!isVisible || !currentEndpoint) return;
        const endpointToLoad = currentEndpoint;

        const cached = cachedResults.get(endpointToLoad);
        if (cached) return;

        const controller = new AbortController();

        async function loadResults() {
            try {
                const response = await fetch(`https://ric-api.sno.mba/${endpointToLoad}`, {signal: controller.signal});
                if (!response.ok) throw new Error(`RIC API returned ${response.status}`);

                const json = await response.text();
                const data: SearchResults = JSONbig({ storeAsString: true }).parse(json);

                if (endpointToLoad === "macros.json") {
                    const stdMacros = await stdlib_macros();
                    const macroMap = new Map<string, SearchEntry>();

                    // Standard-library macros win over API macros.
                    for (const [name, macro] of stdMacros) {
                        const safeName = String(name ?? "").trim();

                        macroMap.set(safeName, [
                            safeName,
                            { ...(macro as Record<string, unknown>), builtin: true },
                        ]);
                    }

                    for (const [name, macro] of Object.entries(data)) {
                        const safeName = String(name ?? "").trim();
                        if (!safeName) continue;

                        if (macroMap.has(safeName)) continue;

                        macroMap.set(safeName, [
                            safeName,
                            {
                                ...(macro as Record<string, unknown>),
                                builtin: false,
                            },
                        ]);
                    }

                    const combinedMacros = Array.from(macroMap.values());

                    cachedResults.set(endpointToLoad, combinedMacros);

                    setLoadedResults({
                        endpoint: endpointToLoad,
                        data: combinedMacros,
                    });
                } else {
                    cachedResults.set(endpointToLoad, data);
                    setLoadedResults({
                        endpoint: endpointToLoad,
                        data,
                    });
                }
            } catch (error: unknown) {
                if ((error as Error).name !== "AbortError")
                    console.error("Could not load RIC search results.", error);
            }
        }

        loadResults();
        return () => controller.abort();
    }, [endpoint, isVisible]);

    useEffect(() => {
        if (!isVisible || mode !== "palettes") return;

        const cacheKey = "palettes";
        const cached = cachedPalettes.get(cacheKey);

        if (cached) {
            setLoadedResults({
                endpoint: cacheKey,
                data: cached,
            });
            return;
        }

        let cancelled = false;

        async function load() {
            try {
                const response = await fetch("/api/palettes");
                if (!response.ok) throw new Error(`Palette API returned ${response.status}`);

                const palettes: Palette = await response.json();
                if (cancelled) return;

                cachedPalettes.set(cacheKey, palettes);
                setLoadedResults({
                    endpoint: cacheKey,
                    data: palettes,
                });
            } catch (error) {
                if (!cancelled) console.error("Could not load palette search results.", error);
            }
        }

        load();
        return () => {cancelled = true};
    }, [mode, isVisible]);

    useEffect(() => {
        if (!isVisible || mode !== "levels") return;

        const cacheKey = "levels";
        const cached = cachedLevels.get(cacheKey);

        if (cached) {
            setLoadedResults({
                endpoint: cacheKey,
                data: cached,
            });
            return;
        }

        let cancelled = false;

        async function load() {
            try {
                const response = await fetch("/api/levels");
                if (!response.ok) throw new Error(`Levels API returned ${response.status}`);

                const levels: LevelRecord = await response.json();
                if (cancelled) return;

                cachedLevels.set(cacheKey, levels);
                setLoadedResults({
                    endpoint: cacheKey,
                    data: levels,
                });
            } catch (error) {
                if (!cancelled) console.error("Could not load level search results.", error);
            }
        }

        load();
        return () => {cancelled = true};

    }, [mode, isVisible]);

    const allEntries: SearchEntry[] = useMemo(() => {
        return results
            ? Array.isArray(results)
                ? results
                : Object.entries(results)
            : [];
    }, [results]);

    // Only bother resolving usernames once the "User" filter is actually in use.
    const creatorFilterActive = (filters.creator ?? []).some((v) => v !== "");

    useEffect(() => {
        if (!creatorFilterActive) return;
        if (mode !== "macros" && mode !== "filters") return;

        const ids = new Set<string>();
        for (const [, data] of allEntries) {
            if (mode === "macros" && isMacroRecord(data) && data.creator) {
                ids.add(data.creator.toString());
            }
            if (mode === "filters" && isFilterRecord(data) && data.author) {
                ids.add(data.author);
            }
        }

        let cancelled = false;

        ids.forEach((id) => {
            fetchDiscordUser(id)
                .then((user) => {
                    if (!cancelled) setResolvedUsers((prev) => ({ ...prev, [id]: user }));
                })
                .catch(() => {
                    if (!cancelled) setResolvedUsers((prev) => ({ ...prev, [id]: null }));
                });
        });

        return () => {
            cancelled = true;
        };
    }, [allEntries, mode, creatorFilterActive]);

    const allResults = useMemo<SelectedSearchResult[]>(() => {
        return allEntries.flatMap(([name, data]): SelectedSearchResult[] => {
            const safeName = String(name ?? "").trim();
            if (!safeName && !(mode === "macros" && isMacroRecord(data) && data.builtin)) return [];
            if (mode === "tiles" && isTileRecord(data))
                return [{ name: safeName, tile: data }];
            if (mode === "macros" && isMacroRecord(data))
                return [{ name: safeName, macro: data }];
            if (mode === "filters" && isFilterRecord(data))
                return [{ name: safeName, filter: data }];
            if (mode === "variants" && isVariantRecord(data))
                return [{ name: safeName, variant: data }];
            if (mode === "flags" && isFlagRecord(data))
                return [{ name: safeName, flag: data }];
            if (mode === "levels" && isLevelRecord(data))
                return [{ name: safeName, level: data }];
            if (mode === "palettes" && isPaletteRecord(data))
                return [{ name: safeName, palette: data }];
            if (mode === "overlays" && isOverlayRecord(data))
                return [{ name: safeName, overlay: data }];
            return [];
        });
    }, [allEntries, mode]);

    const filteredEntries = useMemo(() => {
        return allEntries.filter(([name, data]) => {
            const normalizedName = String(name ?? "").trim();
            const isEmptyBuiltinMacro = mode === "macros"
                && normalizedName === ""
                && isMacroRecord(data)
                && data.builtin;
            if (!normalizedName && !isEmptyBuiltinMacro) return false;

            const searchName = mode === "palettes"
                ? normalizedName.replace(/^[^:]+:/, "")
                : isEmptyBuiltinMacro
                ? "[]"
                : normalizedName;
                

            if (searchQuery) {
                const searchTerms = (mode === "tiles" && isTileRecord(data))
                    ? data.sprite?.[1]
                        ? [data.sprite[1]]
                        : []
                    : (mode === "variants" && isVariantRecord(data))
                    ? data.syntax
                        ?.match(/^<([^>]*)>/)?.[1]
                        ?.split("|")
                        .map(term => term.trim())
                        .filter(Boolean) ?? []
                    : (mode === "flags" && isFlagRecord(data))
                    ? data.syntax
                        ?.match(/^(\((?:[^)]*)\)|^(?:[^=]*))(?:=?.*)?$/)?.[1]
                        ?.split("|")
                        .map(term => term.trim().replace(/^--?/, ""))
                        .filter(Boolean) ?? []
                    : (mode === "levels" && isLevelRecord(data))
                    ? [data.levelid, data.name]
                    : [searchName];

                if (useRegex) {
                    try {
                        const regex = new RegExp(searchQuery, "i");
                        if (!searchTerms.some(term => regex.test(term))) return false;
                    } catch {
                        return false;
                    }
                } else {
                    const query = searchQuery.toLowerCase();
                    if (!searchTerms.some(term => term.toLowerCase().includes(query))) return false;
                }
            }

            for (const [filterKey, filterValues] of Object.entries(filters)) {
                const validValues = filterValues.filter((v) => v !== "" && v !== undefined && v !== null);
                if (validValues.length === 0) continue;

                if (mode === "tiles" && isTileRecord(data)) {
                    if (filterKey === "color") {
                        const [x, y] = data.active_color;
                        const selectedColors = validValues.flatMap((val) => val.split(";"));
                        if (!selectedColors.includes(`${x},${y}`)) return false;
                    }

                    if (filterKey === "iacolor") {
                        const [x, y] = data.inactive_color;
                        const selectedColors = validValues.flatMap((val) => val.split(";"));
                        if (!selectedColors.includes(`${x},${y}`)) return false;
                    }

                    if (filterKey === "tiling") {
                        if (!validValues.includes(data.tiling)) return false;
                    }

                    if (filterKey === "tags") {
                        const selectedTags = validValues.flatMap((val) =>
                            val.split(";").filter(Boolean)
                        );
                        const hasAllTags = selectedTags.every((tag) =>
                            tag.toLowerCase() === "none"
                                ? data.tags.length === 0
                                : data.tags.some((tileTag) =>
                                    tileTag.toLowerCase().includes(tag.toLowerCase())
                                )
                        );
                        if (!hasAllTags) return false;
                    }

                    if (filterKey === "tile:source") {
                        if (!validValues.some((val) => data.sprite[0].toLowerCase() === val.toLowerCase())) return false;
                    }
                }

                if (mode === "macros" && isMacroRecord(data)) {
                    if (filterKey === "creator") {
                        if (!data.creator) return false;
                        if (!matchesUserFilter(data.creator.toString(), validValues, resolvedUsers)) return false;
                    }

                    if (filterKey === "builtin") {
                        if (Boolean(data.builtin) !== validValues.includes("true")) return false;
                    }

                    if (filterKey === "desc") {
                        const matches = validValues.some((val) => data.description.toLowerCase().includes(val.toLowerCase()));
                        if (!matches) return false;
                    }

                    if (filterKey === "value") {
                        const matches = validValues.some((val) => (data.value ?? "").includes(val));
                        if (!matches) return false;
                    }
                }

                if (mode === "filters" && isFilterRecord(data)) {
                    if (filterKey === "creator") {
                        if (!matchesUserFilter(data.author, validValues, resolvedUsers)) return false;
                    }

                    if (filterKey === "mode") {
                        if (data.absolute !== (filters.mode[0] === "true")) return false;
                    }

                    if (filterKey === "date") {
                        for (const dateFilter of validValues) {
                            const [dateMode, dateValue] = dateFilter.split(";", 2);
                            const normalizedDateValue = dateValue?.trim().toLowerCase();
                            if (!normalizedDateValue
                                || ["none", "null", "undefined"].includes(normalizedDateValue)) continue;

                            const selectedTime = new Date(dateValue).getTime();
                            if (Number.isNaN(selectedTime) || data.upload_time == null) return false;

                            const uploadTime = data.upload_time > 1e12
                                ? data.upload_time
                                : data.upload_time * 1000;

                            if (dateMode === "before" && uploadTime >= selectedTime) return false;
                            if (dateMode === "after" && uploadTime <= selectedTime) return false;
                            if (dateMode === "on"
                                && Math.floor(uploadTime / 60000) !== Math.floor(selectedTime / 60000)) return false;
                        }
                    }
                }

                if (mode === "variants" && isVariantRecord(data)) {
                    if (filterKey === "desc") {
                        const matches = validValues.some((val) => data.description.toLowerCase().includes(val.toLowerCase()));
                        if (!matches) return false;
                    }
                }

                if (mode === "flags" && isFlagRecord(data)) {
                    if (filterKey === "desc") {
                        const matches = validValues.some((val) => data.description.toLowerCase().includes(val.toLowerCase()));
                        if (!matches) return false;
                    }
                }

                if (mode === "palettes" && isPaletteRecord(data)) {
                    if (filterKey === "palette:source") {
                        if (!validValues.some((val) => data.source.toLowerCase() === val.toLowerCase())) return false;
                    }

                    if (filterKey === "hascolor") {
                        const colors = data.colors.flat().map((color) => color === null ? "None" : color);
                        if (!validValues.some((val) => colors.some((color) => color.toLowerCase() === val.toLowerCase()))) return false;
                    }
                }

                if (mode === "levels" && isLevelRecord(data)) {
                    if (filterKey === "level:source") {
                        if (!validValues.some((val) => data.source.toLowerCase() === val.toLowerCase())) return false;
                    }
                    
                    if (filterKey === "level:size") {
                        const [width, height] = data.size.split(" × ").map(Number);

                        if (!validValues.some((val) => {
                            const [filterWidth, filterHeight] = val.split(" × ").map(Number);

                            return (
                                (!filterWidth || width === filterWidth) &&
                                (!filterHeight || height === filterHeight)
                            );
                        })) return false;
                    }
                }
            }

            return true;
        });
    }, [allEntries, searchQuery, filters, useRegex, mode, resolvedUsers]);

    useEffect(() => {
        if (!detailsName || !["tiles", "macros", "filters", "variants", "flags", "levels", "palettes"].includes(mode)) {
            restoredDetailsRef.current = null;
            return;
        }

        const detailsKey = `${mode}:${detailsName}`;
        if (restoredDetailsRef.current === detailsKey) return;

        const matchingEntry = allEntries.find(([name]) => String(name ?? "").trim() === detailsName);
        if (!matchingEntry) return;

        const [name, data] = matchingEntry;
        const safeName = String(name ?? "").trim();
        if (mode === "tiles" && isTileRecord(data)) {
            onSelect({ name: safeName, tile: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "macros" && isMacroRecord(data)) {
            onSelect({ name: safeName, macro: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "filters" && isFilterRecord(data)) {
            onSelect({ name: safeName, filter: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "variants" && isVariantRecord(data)) {
            onSelect({ name: safeName, variant: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "flags" && isFlagRecord(data)) {
            onSelect({ name: safeName, flag: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "levels" && isLevelRecord(data)) {
            onSelect({ name: safeName, level: data });
            restoredDetailsRef.current = detailsKey;
        } else if (mode === "palettes" && isPaletteRecord(data)) {
            onSelect({ name: safeName, palette: data });
            restoredDetailsRef.current = detailsKey;
        }
    }, [detailsName, mode, results]);

    const entries = filteredEntries.slice(0, visibleCount);

    const nextImageName = entries
        .map(([name]) => String(name ?? "").trim())
        .find(
            (name) =>
                name &&
                !settledImages.has(name) &&
                !brokenImages.has(name)
        );

    function scheduleNextImage(delay: number) {
        if (imageTimerRef.current) clearTimeout(imageTimerRef.current);
        imageTimerRef.current = setTimeout(() => setImageAttempt((attempt) => attempt + 1), delay);
    }

    function handleImageLoad(name: string) {
        settleImage(name);
    }

    function handleImageError(name: string) {
        const retries = imageRetries.get(name) ?? 0;

        if (retries >= MAX_IMAGE_RETRIES) {
            setBrokenImages(broken => new Set(broken).add(name));
            return;
        }

        // retry only this image, after a delay
        setTimeout(() => {
            setImageRetries(current => new Map(current).set(name, retries + 1));
        }, IMAGE_ERROR_DELAY);
    }

    const totalEntries = filteredEntries.length;
    const hasMore = visibleCount < totalEntries;

    const loadingMoreRef = useRef(false);

    useEffect(() => {
        if (imageTimerRef.current) clearTimeout(imageTimerRef.current);
    }, []);

    useEffect(() => {
        const sentinel = loadMoreRef.current;
        const scrollArea = gridRef.current;

        if (!sentinel || !scrollArea || !hasMore) return;

        loadingMoreRef.current = false;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting || loadingMoreRef.current) return;

                loadingMoreRef.current = true;
                setVisibleCount((count) => count + BATCH_SIZE);
            },
            {
                root: scrollArea,
                rootMargin: "200px 0px",
            },
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, visibleCount]);

    useEffect(() => {
        setVisibleCount(BATCH_SIZE);
        if (imageTimerRef.current) clearTimeout(imageTimerRef.current);
    }, [searchQuery, filters, mode]);

    useEffect(() => {
        loadingMoreRef.current = false;
    }, [visibleCount]);

    useEffect(() => {
        onResultsChange?.(allResults);
    }, [allResults, onResultsChange]);

    const resolveDiscordEmojis = (text: string) => {
        const parts = text.split(/(<a?:\w+:\d+>)/g);

        return parts.map((part, index) => {
            const match = part.match(/^<(a?):(\w+):(\d+)>$/);

            if (!match) {
                return part;
            }

            const [, animated, name, id] = match;

            return (
                <span key={id} className="discord-markdown">
                    <img
                        key={index}
                        src={`https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}`}
                        alt={`:${name}:`}
                        draggable={false}
                        className="discord-emoji discord-custom-emoji"
                    />
                </span>
            );
        });
    };

    /* ---------------------
        RETURNING STATES
    --------------------- */  

    return (<>
            {results && 
                <span className="search-results-label">
                    <h2 style={{ fontWeight: 600 }}>{filteredEntries.length.toLocaleString('en-US')}</h2>
                    &nbsp;
                    <span>{`result${filteredEntries.length != 1 ? "s" : ""} found`}</span>
                </span>
            }
            <div
                ref={(el) => {
                    gridRef.current = el;
                    applyOverflowFade(el, "y");
                }}
                className={`search-results ${mode} ascroll-y`}
                data-loaded={Boolean(results)}
            >
                {!results
                    ? <div className="before-results">
                        {filteredEntries.length === 0 &&
                            <span className="search-loading" role="status">
                                <LoadingIndicator size="max(min(10dvw, 240px), 48px)" />
                            </span>
                        }
                    </div>
                    : filteredEntries.length === 0
                    ? <div className="before-results"><span>No results found</span></div>
                    : ""
                }

                {
                    // Tiles
                }

                {mode === "tiles" &&
                    entries.map(([name, tile], index) => {
                        const safeName = String(name ?? "").trim();
                        const imageUrl = `https://ric-api.sno.mba/tiles/${encodeURIComponent(safeName)}.gif`;
                        const isBroken = brokenImages.has(safeName);
                        const canLoad = settledImages.has(safeName) || safeName === nextImageName;

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `tile-${index}`}
                                onClick={() => {
                                    if (isTileRecord(tile)) onSelect({ name: safeName, tile });
                                }}
                            >
                                {isBroken
                                    ? <div className="search-item-tile search-item-tile-broken"><div/><div/></div>
                                    : canLoad
                                    ? <img
                                        key={`${safeName}-${imageAttempt}`}
                                        className="search-item-tile"
                                        src={imageUrl}
                                        alt=""
                                        aria-hidden="true"
                                        loading="lazy"
                                        decoding="async"
                                        onLoad={() => settleImage(safeName)}
                                        onError={() => {
                                            handleImageError(safeName);
                                            settleImage(safeName);
                                        }}
                                    />
                                    : <span className="search-item-tile pending" aria-hidden="true" />
                                }
                                <span className="search-item-name">{safeName}</span>
                            </button>
                        );
                    })
                }

                {
                    // Macros
                }

                {mode === "macros" &&
                    entries.map(([name, macro], index) => {
                        const safeName = (name ?? "").trim();
                        const isBuiltin = isMacroRecord(macro) && macro.builtin ? "builtin" : "";

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `macro-${index}`}
                                onClick={() => {
                                    if (isMacroRecord(macro)) onSelect({ name: safeName, macro });
                                }}
                            >
                                <span
                                    ref={(el) => applyOverflowFade(el, "y")}
                                    className={`search-item-macro ${isBuiltin}`}
                                >
                                    <span className="macro-brackets">[</span>
                                    <span className="macro-name">{resolveDiscordEmojis(safeName)}</span>
                                    <span className="macro-brackets">]</span>
                                </span>
                            </button>
                        );
                    })
                }

                {
                    // Filters
                }

                {mode === "filters" &&
                    entries.map(([name, filter], index) => {
                        const safeName = String(name ?? "").trim();
                        const imageUrl = `https://ric-api.sno.mba/filters/${encodeURIComponent(safeName)}.png`;
                        const isBroken = brokenImages.has(safeName);
                        const canLoad = settledImages.has(safeName) || safeName === nextImageName;

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `filter-${index}`}
                                onClick={() => {
                                    if (isFilterRecord(filter)) onSelect({ name: safeName, filter });
                                }}
                            >
                                {isBroken 
                                    ? <div className="search-item-tile search-item-tile-broken"><div/><div/></div>
                                    : canLoad
                                    ? <img
                                        key={`${safeName}-${imageAttempt}`}
                                        className="search-item-tile"
                                        src={imageUrl}
                                        alt=""
                                        aria-hidden="true"
                                        loading="lazy"
                                        decoding="async"
                                        onLoad={() => handleImageLoad(safeName)}
                                        onError={() => handleImageError(safeName)}
                                    />
                                    : <span className="search-item-tile pending" aria-hidden="true" />
                                }
                                <span className="search-item-name">{safeName}</span>
                            </button>
                        );
                    })
                }

                {
                    // Variants
                }

                {mode === "variants" &&
                    entries.map(([name, variant], index) => {
                        const safeName = (name ?? "").trim();

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `value-${index}`}
                                onClick={() => {
                                    if (isVariantRecord(variant)) onSelect({ name: safeName, variant });
                                }}
                            >
                                <span
                                    ref={(el) => applyOverflowFade(el, "y")}
                                    className="search-item-variant variant-name"
                                >:{name !== "m_syntax_shim" ? <span>{name}</span> : <s>{name}</s>}
                                </span>
                            </button>
                        );
                    })
                }

                {
                    // Flags
                }

                {mode === "flags" &&
                    entries.map(([name, flag], index) => {
                        const safeName = (name ?? "").trim();

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `flag-${index}`}
                                onClick={() => {
                                    if (isFlagRecord(flag)) onSelect({ name: safeName, flag });
                                }}
                            >
                                <span
                                    ref={(el) => applyOverflowFade(el, "y")}
                                    className="search-item-flag flag-name"
                                >--<span>{name}</span>
                                </span>
                            </button>
                        );
                    })
                }

                {
                    // Levels
                }

                {mode === "levels" &&
                    entries.map(([name, level]) => {
                        const safeName = String(name ?? "").trim();
                        
                        if (!isLevelRecord(level)) return null;

                        const normalizedSource = safeName.replace(/:[^:]+$/, "");

                        const isBroken = brokenImages.has(safeName);
                        const canLoad = settledImages.has(safeName) || safeName === nextImageName;

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={`${safeName}-${imageRetries.get(safeName) ?? 0}`}
                                onClick={() => onSelect({ name: safeName, level })}
                            >
                                {isBroken
                                    ? <div className="search-item-level search-item-level-broken"><div/><div/></div>
                                    : canLoad
                                    ? <img
                                        key={`${safeName}-${imageRetries.get(safeName) ?? 0}`}
                                        className="search-item-level"
                                        src={level.render}
                                        alt=""
                                        onLoad={() => settleImage(safeName)}
                                        onError={() => {
                                            handleImageError(safeName);
                                            settleImage(safeName);
                                        }}
                                    />
                                    : <span className="search-item-level pending" aria-hidden="true" />
                                }
                                <span className="search-item-grouped-name">
                                    <span className="search-item-name">{level.name}</span>
                                    <span className="search-item-subname">{`(${normalizedSource})`}</span>
                                </span>
                            </button>
                        );
                    })
                }

                {
                    // Palettes
                }

                {mode === "palettes" &&
                    entries.map(([name, palette], index) => {
                        const safeName = String(name ?? "").trim();
                        const normalizedName = safeName.replace(/^[^:]+:/, "");

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `palette-${index}`}
                                onClick={() => {
                                    if (isPaletteRecord(palette)) onSelect({ name: safeName, palette });
                                }}
                            >
                                <div className="search-item-palette">
                                    {isPaletteRecord(palette)
                                        ? palette.colors.map((row, index) =>
                                            <div
                                                key={`palette-row-${safeName ?? "unidentified"}-${index}`}
                                                className="search-item-palette-these-colors-row"
                                            >
                                                {row.map((color, jndex) =>
                                                    <div
                                                        key={`palette-this-color-${safeName ?? "unidentified"}-${color}-${jndex}`}
                                                        className="search-item-palette-this-color"
                                                        style={{ "--this-palette-color": color } as React.CSSProperties}
                                                    />
                                                )}
                                            </div>
                                        )
                                        : ""
                                    }
                                </div>
                                <span className="search-item-grouped-name">
                                    <span className="search-item-name">{normalizedName}</span>
                                    <span className="search-item-subname">{`(${isPaletteRecord(palette) ? palette.source : ""})`}</span>
                                </span>
                            </button>
                        );
                    })
                }

                {
                    // Overlays
                }

                {mode === "overlays" &&
                    entries.map(([name, overlay], index) => {
                        const safeName = String(name ?? "").trim();
                        if (!isOverlayRecord(overlay)) return null;

                        return (
                            <button
                                type="button"
                                className="kill-styling search-item"
                                key={safeName || `overlay-${index}`}
                                onClick={() => {
                                    if (isOverlayRecord(overlay)) onSelect({ name: safeName, overlay });
                                }}
                            >
                                <div
                                    className="search-item-overlay"
                                    style={{background: `url(${overlay.url})`}}
                                    aria-hidden="true"
                                />
                                <span className="search-item-name">{safeName}</span>
                            </button>
                        );
                    })
                }

                {hasMore && <>
                    <span className="flex col-span-full" role="status"><LoadingIndicator contained /></span>
                    <div ref={loadMoreRef} />
                </>}
            </div>
    </>);
}
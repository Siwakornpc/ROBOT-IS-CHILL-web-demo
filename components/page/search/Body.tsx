import { useEffect, useState } from "react";
import SearchResults from "./SearchResultsGrid";
import { type SelectedSearchResult } from "./SearchResultsGrid";
import SearchSelect, { type SearchMode } from "./SearchSelect";
import MenuSelect from "@/components/md3/MenuSelect";
import ColorPicker from "@/components/md3/ColorPicker";
import PaletteColorPicker from "@/components/PaletteColorPicker";
import applyOverflowFade from "@/components/OverflowFade";

// cache sprite sources
const tilesSourcePromise: Promise<{
    sources: { value: string; label: string }[];
    tags: { value: string; label: string }[];
}> = fetch("https://ric-api.sno.mba/tiles.json")
    .then((res) => (res.ok ? res.json() : {}))
    .then((data: Record<string, { sprite?: [string, string]; tags?: string[] }>) => {
        const uniqueSources = new Set<string>();
        const uniqueTags = new Set<string>();

        Object.values(data).forEach((tile) => {
            if (tile.sprite?.[0]) uniqueSources.add(tile.sprite[0]);
            tile.tags?.forEach((tag) => uniqueTags.add(tag));
        });

        return {
            sources: Array.from(uniqueSources)
                .sort()
                .map((source) => ({ value: source, label: source })),
            tags: Array.from(uniqueTags)
                .sort()
                .map((tag) => ({ value: tag, label: tag })),
        };
    })
    .catch((err) => {
        console.error("Failed to load tile sources from API:", err);
        return { sources: [], tags: [] };
    });

const paletteSourcePromise: Promise<{ value: string; label: string }[]> = fetch("/api/palettes")
    .then((res) => (res.ok ? res.json() : {}))
    .then((data: Record<string, { source?: string; colors?: (string | null)[][] }>) => {
        const uniqueSources = new Set<string>();

        Object.values(data).forEach((palette) => {
            if (palette.source) {
                uniqueSources.add(palette.source);
            }
        });

        return Array.from(uniqueSources)
            .sort()
            .map((source) => ({
                value: source,
                label: source,
            }));
    })
    .catch((err) => {
        console.error("Failed to load palette sources from API:", err);
        return [];
    });

const levelsSourcePromise: Promise<{ value: string; label: string}[]> = fetch("api/levels")
    .then((res) => (res.ok ? res.json() : {}))
    .then((data: Record<string, { name?: string; source?: string; render?: string }>) => {
        const uniqueSources = new Set<string>();

        Object.values(data).forEach((level) => {
            if (level.source) {
                uniqueSources.add(level.source);
            }
        });

        return Array.from(uniqueSources)
            .sort()
            .map((source) => ({
                value: source,
                label: source,
            }))
    })
    .catch((err) => {
        console.error("Failed to load level sources from API:", err);
        return [];
    });

// --- MAIN FILTER PANEL ---

export function FilterPanel({
    mode,
    onModeChange,
    filters,
    onFiltersChange,
    onToggleFilter,
    showMenu,
}: {
    mode: SearchMode;
    onModeChange: (mode: SearchMode) => void;
    filters: Record<string, string[]>;
    onFiltersChange: (filters: Record<string, string[]>) => void;
    onToggleFilter: () => void;
    showMenu: boolean;
}) {
    const [tileSourceOptions, setTileSourceOptions] = useState<{ value: string; label: string }[]>([]);
    const [tileTagOptions, setTileTagOptions] = useState<{ value: string; label: string }[]>([]);
    const [paletteSourceOptions, setPaletteSourceOptions] = useState<{ value: string; label: string }[]>([]);
    const [levelSourceOptions, setLevelsSourceOptions] = useState<{ value: string; label: string }[]>([]);
    const [sourceSearchQuery, setSourceSearchQuery] = useState("");
    const filteredTileSourceOptions = tileSourceOptions.filter((option) =>
        option.label.toLowerCase().includes(sourceSearchQuery.toLowerCase())
    );
    const filteredPaletteSourceOptions = paletteSourceOptions.filter((option) =>
        option.label.toLowerCase().includes(sourceSearchQuery.toLowerCase())
    );
    const filteredLevelSourceOptions = levelSourceOptions.filter((option) =>
        option.label.toLowerCase().includes(sourceSearchQuery.toLowerCase())
    );
    const filteredTagsOptions = tileTagOptions.length > 0
        ? tileTagOptions.filter((option) =>
            option.label.toLowerCase().includes(sourceSearchQuery.toLowerCase())
        )
        : [{ value: "", label: "Loading tags..." }]

    useEffect(() => {
        tilesSourcePromise.then(({ sources, tags }) => {
            setTileSourceOptions(sources);
            setTileTagOptions([{value:"none",label:"none"}, ...tags]);
        });
        paletteSourcePromise.then(setPaletteSourceOptions);
        levelsSourcePromise.then(setLevelsSourceOptions);
    }, []);
    
    const filterOptions = {
        tiles: [
            { value: "tile:source", label: "Source" },
            { value: "color", label: "Active Color" },
            { value: "iacolor", label: "Inactive Color" },
            { value: "tiling", label: "Tiling" },
            { value: "tags", label: "Tags" },
        ],
        macros: [
            { value: "creator", label: "User" },
            { value: "desc", label: "Description" },
            { value: "value", label: "Value" },
            { value: "builtin", label: "Builtin" },
        ],
        variants: [
            { value: "desc", label: "Description" },
            { value: "syntax", label: "Syntax" },
            { value: "applied", label: "Applied" },
        ],
        flags: [
            { value: "desc", label: "Description" },
            { value: "syntax", label: "Syntax" },
        ],
        filters: [
            { value: "creator", label: "User" },
            { value: "mode", label: "Mode" },
            { value: "date", label: "Upload Date" },
        ],
        levels: [
            { value: "level:source", label: "Source" },
            { value: "level:size", label: "Size" },
        ],
        palettes: [
            { value: "palette:source", label: "Source" },
            { value: "hascolor", label: "Has Color" },
        ],
        overlays: [],
    } as const;

    const currentOptions =
        mode in filterOptions
            ? filterOptions[mode as keyof typeof filterOptions]
            : [];

    const getFilterTitle = (filterType: string) => {
        const match = currentOptions.find((opt) => opt.value === filterType);
        return match ? match.label : filterType;
    };

    const handleAddFilter = (filterType: string) => {
        const existingList = filters[filterType] ?? [];
        const defaultValue =
            filterType === "mode" ? "true" :
            filterType === "builtin" ? "true" :
            filterType === "tiling" ? "none" :
            filterType === "date" ? "on;" :
            ""
        
        const updatedFilters = {
            ...filters,
            [filterType]: [...existingList, defaultValue],
        };
        onFiltersChange(updatedFilters);
    };

    const handleRemoveFilter = (filterType: string, indexToRemove: number) => {
        const updatedList = (filters[filterType] ?? []).filter((_, i) => i !== indexToRemove);
        const updatedFilters = { ...filters };

        if (updatedList.length > 0) updatedFilters[filterType] = updatedList;
        else delete updatedFilters[filterType];

        onFiltersChange(updatedFilters);
    };

    const handleValueChange = (
        filterType: string,
        indexToUpdate: number,
        newValue: string
    ) => {
        const updatedList = [...(filters[filterType] ?? [])];

        updatedList[indexToUpdate] = newValue;

        const updatedFilters = {
            ...filters,
            [filterType]: updatedList,
        };

        onFiltersChange(updatedFilters);
    };

    const activeItems = Object.entries(filters).flatMap(([type, values]) =>
        values.map((value, index) => ({ type, value, index }))
    );

    const renderFilterInput = (type: string, value: string, index: number) => {
        switch (type) {
            case "color":
            case "iacolor": {
                const selectedColors: [number, number][] = value
                    ? value
                        .split(";")
                        .map((pair) => pair.split(",").map(Number))
                        .filter((coords): coords is [number, number] =>
                            coords.length === 2 && !isNaN(coords[0]) && !isNaN(coords[1])
                        )
                    : [];

                return (
                    <PaletteColorPicker
                        multiple={true}
                        selectedColor={selectedColors}
                        onChange={(newColors) => {
                            const formattedValue = newColors.map((c) => `${c[0]},${c[1]}`).join(";");
                            handleValueChange(type, index, formattedValue);
                        }}
                    />
                );
            }

            case "builtin":
                return (
                    <div className="cbtn-group small">
                        <button
                            type="button"
                            className={`btn cbtn ${value === "true" ? "selected" : ""}`}
                            onClick={() => handleValueChange(type, index, "true")}
                        >Builtin
                        </button>
                        
                        <button
                            type="button"
                            className={`btn cbtn ${value === "false" ? "selected" : ""}`}
                            onClick={() => handleValueChange(type, index, "false")}
                        >Custom
                        </button>
                    </div>
                );

            case "creator":
                return (
                    <label className="text-field small has-placeholder">
                        <input
                            type="text"
                            placeholder="Username... | User ID..."
                            value={value}
                            onChange={(e) => handleValueChange(type, index, e.target.value)}
                            autoComplete="off"
                        />
                    </label>
                );

            case "desc":
                return (
                    <label className="text-field">
                        <span className="text-field-label">Description</span>
                        <textarea
                            placeholder=" "
                            value={value}
                            onChange={(e) => handleValueChange(type, index, e.target.value)}
                            rows={2}
                        />
                    </label>
                );

            case "value":
                return (
                    <label className="text-field">
                        <span className="text-field-label">Value</span>
                        <textarea
                            placeholder=" "
                            value={value}
                            onChange={(e) => handleValueChange(type, index, e.target.value)}
                            rows={2}
                        />
                    </label>
                );

            case "tile:source":
                return (
                    <MenuSelect
                        id={`tile-source-select-${index}`}
                        value={value}
                        options={filteredTileSourceOptions}
                        onChange={(newValue) => handleValueChange(type, index, newValue)}
                        trigger={({ getInputProps }) => (
                            <label className="text-field">
                                <span className="text-field-label">Source</span>
                                <input
                                    {...getInputProps({
                                        type: "text",
                                        placeholder: "",
                                        value: value,
                                        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                                            setSourceSearchQuery(e.target.value);
                                            handleValueChange(type, index, e.target.value);
                                        },
                                        autoComplete: "off",
                                    })}
                                />
                            </label>
                        )}
                    />
                );
            
            case "tags": {
                const selectedTags = value
                    ? value.split(";").filter(Boolean)
                    : [];

                const addTag = (tag: string) => {
                    if (!tag || selectedTags.includes(tag)) return;

                    handleValueChange(
                        type,
                        index,
                        [...selectedTags, tag].join(";")
                    );

                    setSourceSearchQuery("");
                };

                const removeTag = (tag: string) => {
                    handleValueChange(
                        type,
                        index,
                        selectedTags.filter(t => t !== tag).join(";")
                    );
                };

                return (
                    <div className="flex flex-col gap-[8px]">
                        <MenuSelect
                            id={`tag-select-${index}`}
                            value=""
                            options={filteredTagsOptions.filter(
                                option => !selectedTags.includes(option.value)
                            )}
                            onChange={addTag}
                            trigger={({ getInputProps }) => (
                                <div className="flex w-full gap-[8px]">
                                    <label className="text-field min-w-0 flex-1">
                                        <i className="icon">label</i>
                                        <span className="text-field-label">Tags</span>
                                        <input
                                            {...getInputProps({
                                                type: "text",
                                                placeholder: "",
                                                value: sourceSearchQuery,
                                                onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                                                    setSourceSearchQuery(e.target.value);
                                                },
                                                autoComplete: "off",
                                            })}
                                        />
                                    </label>
                                </div>
                            )}
                        />
                        {selectedTags.length !== 0 && 
                            <div className="chip-group ascroll-x">
                                {selectedTags.map(tag => (
                                    <div key={tag} className="chip input-chip">
                                        <span>{tag}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeTag(tag)}
                                            className="flex chip-remove"
                                        ><i className="icon">close</i>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        }
                    </div>
                );
            }
            
            case "level:source":
                return (<MenuSelect
                        id={`level-source-select-${index}`}
                        value={value}
                        options={filteredLevelSourceOptions}
                        onChange={(newValue) => handleValueChange(type, index, newValue)}
                        trigger={({ getInputProps }) => (
                            <label className="text-field">
                                <span className="text-field-label">Source</span>
                                <input
                                    {...getInputProps({
                                        type: "text",
                                        placeholder: "",
                                        value: value,
                                        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                                            setSourceSearchQuery(e.target.value);
                                            handleValueChange(type, index, e.target.value);
                                        },
                                        autoComplete: "off",
                                    })}
                                />
                            </label>
                        )}
                    />
                );

            case "level:size": {
                const [width = "", height = ""] = value.split(" × ", 2);

                return (
                    <div className="text-field-group horizontal">
                        <label className="text-field">
                            <span className="text-field-label">Width</span>
                            <input
                                type="number"
                                placeholder=""
                                value={width}
                                onChange={(e) =>
                                    handleValueChange(
                                        type,
                                        index,
                                        `${e.target.value} × ${height}`
                                    )
                                }
                            />
                        </label>
                        <label className="text-field">
                            <span className="text-field-label">Height</span>
                            <input
                                type="number"
                                placeholder=""
                                value={height}
                                onChange={(e) =>
                                    handleValueChange(
                                        type,
                                        index,
                                        `${width} × ${e.target.value}`
                                    )
                                }
                            />
                        </label>
                    </div>
                );
            }

            case "palette:source":
                return (
                    <MenuSelect
                        id={`palette-source-select-${index}`}
                        value={value}
                        options={filteredPaletteSourceOptions}
                        onChange={(newValue) => handleValueChange(type, index, newValue)}
                        trigger={({ getInputProps }) => (
                            <label className="text-field">
                                <span className="text-field-label">Source</span>
                                <input
                                    {...getInputProps({
                                        type: "text",
                                        placeholder: "",
                                        value: value,
                                        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                                            setSourceSearchQuery(e.target.value);
                                            handleValueChange(type, index, e.target.value);
                                        },
                                        autoComplete: "off",
                                    })}
                                />
                            </label>
                        )}
                    />
                );

            case "tiling":
                return (
                    <MenuSelect
                        value={value}
                        options={[
                            { value: "none", label: "None" },
                            { value: "static", label: "Static" },
                            { value: "animated", label: "Animated" },
                            { value: "directional", label: "Directional" },
                            { value: "animated_directional", label: " Animated Directional" },
                            { value: "character", label: "Character" },
                            { value: "tiling", label: "Tiling" },
                            { value: "diagonal_tiling", label: "Diagonal Tiling" },
                            { value: "custom", label: "Custom" },
                        ]}
                        onChange={(newValue) => handleValueChange(type, index, newValue)}
                    />
                );

            case "mode":
                return (
                    <div className="cbtn-group small">
                        <button
                            type="button"
                            className={`btn cbtn ${value === "true" ? "selected" : ""}`}
                            onClick={() => handleValueChange(type, index, "true")}
                        >Absolute
                        </button>
                        
                        <button
                            type="button"
                            className={`btn cbtn ${value === "false" ? "selected" : ""}`}
                            onClick={() => handleValueChange(type, index, "false")}
                        >Relative
                        </button>
                    </div>
                );

            case "date": {
                const [dateMode = "on", dateValue = ""] = value.split(";", 2);

                return (
                    <div className="flex flex-col gap-[4px]">
                        <div className="cbtn-group small">
                            <button
                                type="button"
                                className={`btn cbtn ${dateMode === "before" ? "selected" : ""}`}
                                data-tab_action="before"
                                onClick={() => handleValueChange(type, index, `${"before"};${dateValue}`)}
                            >Before
                            </button>
                            <button
                                type="button"
                                className={`btn cbtn ${dateMode === "on" ? "selected" : ""}`}
                                data-tab_action="on"
                                onClick={() => handleValueChange(type, index, `${"on"};${dateValue}`)}
                            >On
                            </button>
                            <button
                                type="button"
                                className={`btn cbtn ${dateMode === "after" ? "selected" : ""}`}
                                data-tab_action="after"
                                onClick={() => handleValueChange(type, index, `${"after"};${dateValue}`)}
                            >After
                            </button>
                        </div>
                        <label className="text-field">
                            <span className="text-field-label">Date</span>
                            <input
                                type="datetime-local"
                                placeholder=" "
                                value={dateValue}
                                onChange={(e) => handleValueChange(type, index, `${dateMode};${e.target.value}`)}
                                autoComplete="off"
                                className="w-full"
                            />
                        </label>
                    </div>
                )
            }
            
            case "hascolor":
                return (
                    <ColorPicker
                        value={value}
                        onChange={(color) => handleValueChange(type, index, color ?? "None")}
                        hasNone={true}
                    />
                );

            default:
                return (
                    <label className="text-field small has-placeholder">
                        <input
                            type="text"
                            placeholder="Filter..."
                            value={value}
                            onChange={(e) => handleValueChange(type, index, e.target.value)}
                            autoComplete="off"
                        />
                    </label>
                );
        }
    };
    
    const [isFlexibleMenu, setIsFlexibleMenu] = useState(false);
    
    useEffect(() => {
        function handleResize() {
            setIsFlexibleMenu(window.innerWidth <= 790);
        }
    
        // Set initial state
        handleResize();
        window.addEventListener("resize", handleResize);
    
        // Cleanup
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    return (
        <div className={`filter-controls ${isFlexibleMenu ? "fc-fxb" : ""} ${showMenu ? "opened" : ""}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <button
                    type="button"
                    className="btn ibtn small plain"
                    onClick={onToggleFilter}
                ><span className="icon">arrow_back</span>
                </button>
                <p className="text-label">Search</p>
                <SearchSelect value={mode} onChange={onModeChange} />
            </div>

            <hr />

            {currentOptions.length > 0 && <>
                <p className="text-label">Filters</p>
                <div className="stack">
                    <div ref={(el) => applyOverflowFade(el, "y")} className="filter-section ascroll-y fc-fxb">
                        {activeItems.map(({ type, value, index }) => (
                            <div key={`${type}-${index}`} className="filter-item">
                                <div className="filter-item-title">
                                    <span className="filter-title">{getFilterTitle(type)}</span>
                                    <button
                                        type="button"
                                        className="btn ibtn xsmall plain"
                                        onClick={() => handleRemoveFilter(type, index)}
                                    ><i className="icon">remove</i>
                                    </button>
                                </div>
                                {renderFilterInput(type, value, index)}
                            </div>
                        ))}
                    </div>
                    
                    <MenuSelect
                        id={"filter-select"}
                        value=""
                        options={currentOptions}
                        onChange={handleAddFilter}
                        triggerValue={() => <i className="icon">add</i>}
                        className="btn ibtn medium primary square self-end justify-self-end z-1"
                    />
                </div>
            </>}
        </div>
    );
}

export default function Body({
    mode,
    onSelect,
    detailsName,
    searchQuery,
    onSearchQueryChange,
    filters = {},
    useRegex,
    onRegexChange,
    onToggleFilter,
    showMenu,
    onResultsChange,
}: {
    mode: SearchMode;
    onSelect: (selected: SelectedSearchResult) => void;
    detailsName: string | null;
    searchQuery: string;
    onSearchQueryChange: (value: string) => void;
    filters?: Record<string, string[]>;
    useRegex: boolean;
    onRegexChange: (value: boolean) => void;
    onToggleFilter: (value: boolean) => void;
    showMenu: boolean;
    onResultsChange?: (results: SelectedSearchResult[]) => void;
}) {
    return (
        <main style={{ width: "stretch" }}>
            <div className="main-body">
                <div className="flex justify-between items-center gap-[4px]">
                    <label className="btn ibtn medium plain search-menu-btn">
                        <input
                            type="checkbox"
                            className="hidden"
                            checked={showMenu}
                            onChange={(e) => onToggleFilter(e.currentTarget.checked)}
                        />
                        <span className="btn-false"><i className="icon">menu</i></span>
                        <span className="btn-true"><i className="icon">menu_open</i></span>
                    </label>
                    <div className="search">
                        <i className="icon">search</i>
                        <input
                            className="searchbar"
                            placeholder="search for something..."
                            value={searchQuery}
                            onChange={(e) => onSearchQueryChange(e.target.value)}
                        />
                        <label className="btn ibtn small plain search-btn">
                            <input
                                type="checkbox"
                                className="hidden"
                                checked={useRegex}
                                onChange={(e) => onRegexChange(e.target.checked)}
                            />
                            <i className="icon">regular_expression</i>
                        </label>
                    </div>
                </div>
                
                <SearchResults
                    key={mode}
                    mode={mode}
                    onSelect={onSelect}
                    detailsName={detailsName}
                    searchQuery={searchQuery}
                    filters={filters}
                    useRegex={useRegex}
                    onResultsChange={onResultsChange}
                />
            </div>
        </main>
    );
}
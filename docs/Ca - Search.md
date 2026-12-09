Search uses [ric-api.sno.mba](https://ric-api.sno.mba) for metadata that is readily available through its API. For details that are not exposed there, it reads the relevant files or directories directly from GitHub.

You can search using plain text or regular expressions.


# Tiles
-# `/tiles.json`
Retrieves metadata for each tile from the bot's database. The response is an object keyed by tile name:
```text
NAME: {
    "active_color": [ACTIVE_COLOR_X <integer>, ACTIVE_COLOR_Y <integer>],
    "inactive_color": [INACTIVE_COLOR_X <integer>, INACTIVE_COLOR_Y <integer>],
    "sprite": [SOURCE <string>, SPRITE <string>],
    "tiling": TILING_MODE <string>,
    "tags": TAGS <list of strings>
}
```
The API does not provide the frame numbers used by each tiling mode, so those are defined in `image_tiling.ts`, alongside the tiling sets.

Custom tiling data comes from the sprite's `.toml` file at `.../custom/SOURCE.toml`. These files can specify additional frames:
```text
extra_frames: FRAMES <list of integers>
```

Tile images are displayed using the `/tiles/NAME.gif` endpoint. [[+]](https://github.com/ROBOT-IS-CHILL/robot-is-chill-browser-compatible/blob/main/docs/I%20-%20Rest%20API.md)


# Macros
-# `/macros.json`
Fetches macro metadata as an object keyed by macro name:
```text
NAME: {
    "creator": CREATOR_ID <integer>,
    "value": VALUE <string>,
    "description": DESCRIPTION <string>
}
```
Creator IDs can exceed JavaScript's safe integer range. The app parses the response with `json-bigint`, storing integer values as strings so their precision is preserved.


# Filters
-# `/filters.json`
Retrieves metadata for each filter from the bot's database. The response is an object keyed by filter name:
```text
NAME: {
    "author": AUTHOR_ID <integer>,
    "absolute": IS_ABSOLUTE <boolean>,
    "upload_time": UPLOAD_TIME <integer>
}
```
As with macro creator IDs, author IDs are stored as strings to avoid precision loss. Filter images may load more slowly than GIFs because they use the PNG format, which typically produces larger files.


# Variants & Flags
Variant and flag definitions are read from the GitHub source and compiled into records with these fields:
```text
MAIN_VARIANT_NAME: {
    "description": <string>,
    "syntax": <string>,
    "applied": <string>
}
```
```text
MAIN_FLAG_NAME: {
    "syntax": <string>,
    "description": <string>
}
```
Their syntax is displayed with a custom TypeScript-like highlighter.


# Levels
The Levels search category is not yet implemented.


# Palettes
Palettes are read from the GitHub repository. Each palette image is decoded with `pngjs` and converted into a two-dimensional array of hex color strings; transparent pixels are represented as `null`. Each result has this shape:
```text
SOURCE:NAME: {
    "source": SOURCE <string>,
    "colors": COLORS <two-dimensional list of strings or null>
}
```
The key combines the source and palette name (`SOURCE:NAME`) so palettes with the same name from different sources remain distinct and searchable. Palettes are displayed as `NAME (SOURCE)` in both the results and details panels.


# Overlays
Overlay names are defined directly in the app repository rather than fetched from a JSON endpoint. The app constructs each image URL from its name:
```text
NAME: {
    "url": <string>
}
```
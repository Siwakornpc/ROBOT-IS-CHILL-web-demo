Search uses [ric-api.sno.mba](https://ric-api.sno.mba) for metadata that is readily available through its API. For details that are not exposed there, it reads the relevant files or directories directly from GitHub.

You can search using plain text, or regular expressions to search for a more flexible range.

# Tiles
-# `/tiles.json`
Retrieves metadata for each tile from the bot's database. The response is an object keyed by tile name:
```json
NAME: {
	"active_color": [ACTIVE_COLOR_X <int>, ACTIVE_COLOR_Y <int>],
    "inactive_color": [INACTIVE_COLOR_X <int>, INACTIVE_COLOR_Y <int>],
    "sprite": [SOURCE <string>, SPRITE <string>],
    "tiling": TILING_MODE <string>,
    "tags": TAGS <list[string]>
}
```
Since the API does not provide us the frame numbers used by each tiling mode, those were defined in `image_tiling.ts`, alongside the tiling sets.

Custom tiling data comes from the sprite's `.toml` file at `.../custom/SOURCE.toml`which these files can specify additional frames:
```toml
extra_frames: FRAMES <list[int]>
```

It is then displayed in the items using the `/tiles/NAME.gif` endpoint. [[+]](https://github.com/ROBOT-IS-CHILL/robot-is-chill-browser-compatible/blob/main/docs/I%20-%20Rest%20API.md)

# Macros
-# `/macros.json`
Fetches macro metadata as an object keyed by macro name:
```json
NAME: {
    "creator": AUTHOR_ID <int>,
    "value": VALUE <string>,
    "description" DESCRIPTION <string>
}
```
Discord's user ID is a 32-number ID, which can exceed JavaScript's safe integer range ((2 ** 31) - 1). The app parses the response with json-bigint, which stores integer values as strings to avoid losing precision.

# Filters
-# `/filters.json`
Retrieves metadata for each filter from the bot's database. The response is an object keyed by filter name:
```json
NAME: {
    "author": AUTHOR_ID <int>,
    "absolute": IS_ABSOLUTE <bool>,
    "upload_time" UPLOAD_TIME <int>
}
```
As with macro creator IDs, author IDs are stored as strings to avoid precision loss. Filter images may load more slowly than GIFs because they use the PNG format, which typically produces larger files.

For the same reason, ID has to be saved as string. Filter images may load more slowly than GIFs because they use the PNG format, which they have a larger files depending on how the image was processed.

# Variants & Flags
Variant and flag definitions are read from the GitHub source and compiled into records with these fields:
```text
MAIN_VARIANT_NAME: {
    "description": <string>,
    "syntax": <string>,
    "applied": <string>
}
```
```json
MAIN_FLAG_NAME: {
    "syntax": <string>,
    "description": <string>
}
```
Their syntax is displayed with a custom TypeScript-like highlighter.

# Levels
Levels are stored inside another repository of [browser-compatible](https://github.com/Siwakornpc/robot-is-chill-browser-compatible). For world with large amount of files that can get truncated, using `git clone` inside, stored, and construct it:
```json
SOURCE:LEVELID: {
    "name": SOURCE <string>,
    "source": SOURCE <string>,
    "levelid": LEVELID <string>,
    "render": RENDER <string>,
}
```
The render object is used for displaying the GIF preview of that level.

To prevent levels from overwritting, the name identifier combines the source and level id (`SOURCE:LEVELID`) to remain distinct and searchable. Levels are displayed as `NAME (SOURCE)` in both the results and details panels.

# Palettes
Palettes are read from the GitHub repository. Each palette image is decoded with `pngjs` and converted into a two-dimensional array of hex color strings; transparent pixels are represented as `null`. Each result has this shape:
```json
SOURCE:NAME: {
    "source": SOURCE <string>,
    "colors": COLORS <list[[string || null]]>
}
```
To prevent levels from overwritting, the name identifier combines the source and palette name (`SOURCE:NAME`) to remain distinct and searchable. Palette are displayed as `NAME (SOURCE)` in both the results and details panels.

# Overlays
Overlay names are defined directly in the app repository rather than fetched from a JSON endpoint. The app constructs each image URL from its name:
```json
NAME: {
    "url": <string>
}
```
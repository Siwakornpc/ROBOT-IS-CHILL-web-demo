The filters below narrow results in the supported search categories described in **Ca**.

Search uses [ric-api.sno.mba](https://ric-api.sno.mba) for metadata that is readily available through its API. For details that are not exposed there, it reads the relevant files or directories directly from GitHub.

# Tiles
-# `/tiles.json`
```json
NAME: {
	"active_color": [ACTIVE_COLOR_X <int>, ACTIVE_COLOR_Y <int>],
    "inactive_color": [INACTIVE_COLOR_X <int>, INACTIVE_COLOR_Y <int>],
    "sprite": [SOURCE <string>, SPRITE <string>],
    "tiling": TILING_MODE <string>,
    "tags": TAGS <list[string]>
}
```
Search for tiles by their display name or original filename.

- `active_color`: Select colors in the palette picker to find tiles with matching active colors.
- `inactive_color`: Works like Active Color, but matches inactive colors.
- `sprite`: Filter tiles by the source of their sprite.
- `tiling`: Filter tilings from a dropdown-text input, containing all tilings
- `tags`: Filter for a list of tags using a text type input.

# Macros
-# `/macros.json`
```json
NAME: {
    "creator": AUTHOR_ID <int>,
    "value": VALUE <string>,
    "description" DESCRIPTION <string>,
    "builtin" BUILTIN  <string>,
}
```
- `creator`: Find macros by the creator's user ID, username, or display name.
- `value`: Find macros whose value contains the entered text.
- `description`: Find macros whose description contains the entered text.
- `builtin`: Use the checkbox to show built-in macros or user-created macros.

# Filters
-# `/filters.json`
```json
NAME: {
    "author": AUTHOR_ID <integer>,
    "absolute": IS_ABSOLUTE <boolean>,
    "upload_time": UPLOAD_TIME <integer>
}
```
- `author`; Find filters by the creator's user ID, username, or display name.
- `absolute` [Mode]: Choose between absolute and relative filters.
- `upload_time` [Upload Date]: Find filters uploaded before, on, or after the selected local date and time.

# Variants & Flags
```json
MAIN_VARIANT_NAME: {
    "description": <string>,
    "syntax": <string>,
    "applied": <string>
}
```
Variants and flags can be searched by display name or native name.

- `description`: Find variants whose description contains the entered text.
- `syntax`: Filter variants by their syntax.
- `applied`: Filter variants by their applied form.

```json
MAIN_FLAG_NAME: {
    "syntax": <string>,
    "description": <string>
}
```
- `syntax`: Filter flags by their syntax.
- `description`: Find flags whose description contains the entered text.

You can also search for variants and flags using native variant syntax.

# Levels
```json
LEVEL_I: {
    "name": SOURCE <string>,
    "source": SOURCE <string>,
    "levelid": LEVELID <string>,
}
```
- `name`: Searches for the name of the level.
- `source`: Choose a level source from the text dropdown.
- `levelid`: Searches for the ID of the level.

# Palettes
```json
NAME: {
    "source": SOURCE <string>,
    "colors": COLORS <list[[string || null]]>
}
```
- `source`: Choose a palette source from the text dropdown.
- `colors` [Has Colors]: Use the color picker to search by hex color, RGB values, or `None` for transparent pixels.

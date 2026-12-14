The filters below narrow results in the supported search categories described in **Ca**.

Search uses [ric-api.sno.mba](https://ric-api.sno.mba) for metadata that is readily available through its API. For details that are not exposed there, it reads the relevant files or directories directly from GitHub.

# Tiles
-# `/tiles.json`
```text
NAME: {
    "active_color": [ACTIVE_COLOR_X <integer>, ACTIVE_COLOR_Y <integer>],
    "inactive_color": [INACTIVE_COLOR_X <integer>, INACTIVE_COLOR_Y <integer>],
    "sprite": [SOURCE <string>, SPRITE <string>],
    "tiling": TILING_MODE <string>,
    "tags": TAGS <list of strings>
}
```
Search for tiles by their display name or original filename.

- **Active Color:** Select colors in the palette picker to find tiles with matching active colors.
- **Inactive Color:** Works like Active Color, but matches inactive colors.
- **Sprite Source:** Filter tiles by the source of their sprite.
- **Tiling:** Choose a tiling mode from the text dropdown.
- **Tags:** Enter one or more tags to filter the results.

# Macros
-# `/macros.json`
```text
NAME: {
    "creator": CREATOR_ID <integer>,
    "value": VALUE <string>,
    "description": DESCRIPTION <string>
}
```

- **Creator:** Find macros by the creator's user ID, username, or display name.
- **Value:** Find macros whose value contains the entered text.
- **Description:** Find macros whose description contains the entered text.
- **Built-in:** Use the checkbox to show built-in macros or user-created macros.

# Filters
-# `/filters.json`
```text
NAME: {
    "author": AUTHOR_ID <integer>,
    "absolute": IS_ABSOLUTE <boolean>,
    "upload_time": UPLOAD_TIME <integer>
}
```

- **Author:** Find filters by the creator's user ID, username, or display name.
- **Mode:** Choose between absolute and relative filters.
- **Upload Date:** Find filters uploaded before, on, or after the selected local date and time.

# Variants & Flags
```text
MAIN_VARIANT_NAME: {
    "description": <string>,
    "syntax": <string>,
    "applied": <string>
}
```

Variants and flags can be searched by display name or native name.

- **Description:** Find variants whose description contains the entered text.
- **Syntax:** Filter variants by their syntax.
- **Applied:** Filter variants by their applied form.

```text
MAIN_FLAG_NAME: {
    "syntax": <string>,
    "description": <string>
}
```

- **Syntax:** Filter flags by their syntax.
- **Description:** Find flags whose description contains the entered text.

You can also search for variants and flags using native variant syntax.

# Levels
The Levels search category is not yet implemented.

# Palettes
```text
NAME: {
    "source": SOURCE <string>,
    "colors": COLORS <two-dimensional list of strings or null>
}
```

- **Source:** Choose a palette source from the text dropdown.
- **Has Color:** Use the color picker to search by hex color, RGB values, or `None` for transparent pixels.

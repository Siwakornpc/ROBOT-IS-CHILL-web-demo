Plugins can optionally provide declarative settings in a JSON file in their plugin folder. Add its relative path to `pack.json`:

```json
{
    "settings": "settings.json"
}
```

When this property is present, the plugin details panel has a **Settings** tab. Settings are persisted in the browser per plugin; plugins without the property do not show the tab. Declared defaults are available through the settings API even before a user changes them.

# Definition

A settings file contains a title and groups of rows. A row has a unique `key`, a label, and one or more controls. Every control in a row shares that row's value.

```json
{
    "title": "Cool Plugin",
    "groups": [
        {
            "title": "Visuals",
            "rows": [
                {
                    "key": "spriteScale",
                    "label": "Sprite Scale",
                    "icon": "zoom_in",
                    "controls": [
                        { "type": "slider", "min": 1, "max": 4, "step": 1, "default": 2 },
                        { "type": "badge", "bindValue": true, "suffix": "x" },
                        { "type": "button", "label": "Reset", "action": "resetScale" }
                    ]
                },
                {
                    "key": "advanced",
                    "label": "Advanced",
                    "collapsible": true,
                    "controls": [
                        { "type": "switch", "default": false }
                    ],
                    "children": [
                        {
                            "key": "mode",
                            "label": "Mode",
                            "controls": [
                                {
                                    "type": "segmented",
                                    "default": "fast",
                                    "options": [
                                        { "label": "Fast", "value": "fast" },
                                        { "label": "Quality", "value": "quality" }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ]
}
```

Supported controls are `color`, `slider`, `badge`, `button`, `buttonGroup`, `select`, `segmented`, `switch`, `toggleButton`, `text`, and `file`. Rows can combine controls. `children` are shown when their parent is expanded; when a collapsible row contains a switch, the switch gates its children. A collapsible row without a switch uses `defaultExpanded` for its initial state. Use a child row with `"type": "control"` and the same `"key"` as its parent to put controls in a separate full-width row while showing a bound badge in the collapsible header.

A group can include an `actions` array to render a button group below its row container. These buttons use the same options and action handlers as row buttons; their action receives `undefined` as its value and the full settings snapshot.

```json
{
    "title": "Appearance",
    "rows": [],
    "actions": [
        { "label": "Reset all", "action": "reset", "variant": "primary" }
    ]
}
```

# Control presentation and conditions

Sliders accept `size` (`xsmall`, `small`, `medium`, `large`, or `xlarge`), an optional `icon`, and `showTicks`. Ticks are off by default; set `showTicks` to `true` and provide a positive `step` to display them:

```json
{
    "type": "slider",
    "min": 0,
    "max": 10,
    "step": 1,
    "showTicks": true
}
```

Text controls accept an optional `inputType` (`text`, `search`, `url`, `tel`, `email`, `password`, `number`, `date`, `datetime-local`, `month`, `week`, or `time`), `label`, `placeholder`, and `ariaLabel`. A visible `label` and a placeholder are optional; without either, the field has no visible label or hint. The default input type is `text`.

```json
{
    "type": "text",
    "inputType": "url",
    "placeholder": "Paste an image URL"
}
```

Buttons accept `size`, `variant` (`primary`, `secondary`, `tertiary`, their `*-container` variants, `outlined`, or `plain`), optional `icon`, `width`, `iconOnly`, and `square`. Set `"square": true` to apply the `.square` button style. Text buttons require `label`; icon-only buttons require `icon` and an accessible `ariaLabel` (or `label`). Button `width` can be a positive pixel number, supported CSS length, or `auto`/`fit-content`/`max-content`/`min-content`.

Row, slider, and button icons, plus `select` and `segmented` option icons, can be a Material Symbols name or an SVG object with either a plugin-relative `src` path or inline `markup` (up to 128 KB):

```json
{ "icon": { "src": "icons/palette.svg" } }
```

```json
{ "icon": { "markup": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"currentColor\" d=\"M12 2 2 22h20z\"/></svg>" } }
```

SVG file paths must stay inside the plugin folder and end in `.svg`. SVGs are embedded as images rather than inserted into the page markup.

Segmented controls use the app's `cbtn-group` style and accept the same `size` values. Each option can include an optional icon using either format above. Set `"multiple": true` to allow multiple selected options; its setting value is an array of option values, and its `default` must also be an array:

```json
{
    "type": "segmented",
    "size": "medium",
    "multiple": true,
    "default": ["spaces"],
    "options": [
        { "label": "Spaces", "value": "spaces", "icon": "space_bar" },
        { "label": "Tabs", "value": "tabs", "icon": "tab" },
        { "label": "Newlines", "value": "newlines", "icon": "keyboard_return" }
    ]
}
```

Select options can nest using `children`, matching `MenuSelect` submenus. Only leaf options are selectable, and the setting stores the selected leaf's `value`:

```json
{
    "type": "select",
    "options": [
        {
            "label": "Visuals",
            "value": "visuals",
            "children": [
                { "label": "Pixel art", "value": "pixel", "icon": "grid_view" },
                {
                    "label": "Smooth",
                    "value": "smooth",
                    "children": [
                        { "label": "Bilinear", "value": "bilinear" },
                        { "label": "Trilinear", "value": "trilinear" }
                    ]
                }
            ]
        }
    ]
}
```

Use `buttonGroup` for a row of normal action buttons styled with the app's `btn-group` class. Each button has its own `label` (or `icon` with `iconOnly: true`), `action`, and optional `size`, `variant`, `icon`, `width`, `square`, and `visibleWhen`:

```json
{
    "type": "buttonGroup",
    "buttons": [
        { "label": "Apply", "action": "apply", "size": "medium", "variant": "primary" },
        { "label": "Reset", "action": "reset", "size": "small", "variant": "outlined" }
    ]
}
```

Use `visibleWhen` on a row or control to conditionally show it based on another setting. Exactly one comparison is allowed:

```json
{
    "key": "shaderFile",
    "label": "Shader File",
    "visibleWhen": { "key": "shaderPreset", "equals": "vhs" },
    "controls": [{ "type": "file", "accept": ".glsl,.frag" }]
}
```

Conditions support `equals`, `notEquals`, `truthy`, and `falsy`. They read the current value for the named setting and do not execute plugin code.

# Actions and custom rows

Register button actions in the plugin script. Actions receive the row's current value and a snapshot of all settings:

```js
plugin.registerSettingsAction("resetScale", (_value, settings) => {
    plugin.settings.set("spriteScale", 2);
});
```

The `plugin.settings` API has `get(key?)`, `set(key, value)`, and `reset()` methods. `get()` without a key returns the full settings object.

Custom rows let a plugin render its own React element without embedding executable markup in JSON. Register a component with `plugin.registerSettingsRenderer`; it receives the row's `value`, all `settings`, and an `onChange(value)` callback:

```jsx
plugin.registerSettingsRenderer("preview", ({ value, settings, onChange }) => (
    <div className="row-group">
        <span>Preview: {String(value ?? settings.spriteScale)}</span>
        <button className="btn small" onClick={() => onChange("updated")}>Update</button>
    </div>
));
```

Reference it from the JSON:

```json
{
    "type": "custom",
    "renderer": "preview"
}
```

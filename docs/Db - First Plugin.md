# Creating Your First Plugin

Before creating your first plugin, there are a few things you should know. The plugin ID must be unique and should remain unchanged after publication. Do not use another plugin's ID or reuse an existing ID.

# Setup

Fork the [repository](https://github.com/Siwakornpc/ric-web-demo-plugins), clone it to your computer, then navigate to `plugins/` and create a folder for your plugin.

The structure should look like this:
```text
plugins/
└── my-pack/
```

You can name this folder whatever you want. It is used to organize your plugin files.

Inside your plugin folder, create a JSON file called `pack.json`. This file is required to identify and load your plugin.

Use the following structure:

```json
{
    "id": <string>,
    "name": <string>,
    "version": <string>,
    "plugin_format": 3,
    "supported_formats": [<number>, <number>],
    "icon": <string>,
    "main": <string>,
    "description": <string>
}
```
__Required fields__
- `id`: The unique ID of your plugin. Once a plugin has been published, its ID should remain unchanged. Do not use another plugin's ID or reuse an existing ID.
- `name`: The name of the plugin.
- `version`: The version of the plugin.
- `plugin_format`: The plugin API format version. It determines which properties and functions are available to the plugin. The current format version is `3`.
- `supported_formats`: Supported formats for the plugin, if the range of the formats can still run the plugin.
- `icon`: The path to the plugin's icon file.
- `main`: The path to the main script (entry point) of your plugin.
- `description`: A short description of the plugin.
__Automatically assigned after verification__
- `publisher.id`: The publisher's GitHub user ID.
- `publisher.username`: The publisher's GitHub username.

These fields are verified and assigned through the repository's GitHub Actions workflow after a Pull Request is submitted. Do not manually enter another user's information.

The supported icon file types are `png`, `jpg/jpeg`, `gif`, `webp`, and `svg`.

For example, your `pack.json` could look like this:
```json
{
    "id": "rottiki.myplugin",
    "name": "My First Plugin",
    "version": "1.0.0",
    "plugin_format": 3,
    "icon": "plugin-icon.svg",
    "main": "runner.js",
    "description": "This is my first plugin"
}
```

If you want to explain your plugin in more detail, you should include a `README.md` file and use it to provide additional documentation.

# Running the Main Script
To make your plugin work, include a main script file, such as `runner.js`, and specify its path using the `"main"` property in `pack.json`.

The main script is the entry point of your plugin. It runs when your plugin is loaded. Without it, your plugin cannot execute its code.

First, create a small program that outputs a message in the console:
```js
console.log("Hello World!");
```

Install the plugin and open your browser's DevTools (`Ctrl` + `Shift` + `I` or `F12`), then open the **Console** tab.

If the console displays `Hello World!` without any errors, your main script has been successfully loaded.

Your plugin can contain the following file types: `js`, `jsx`, `json`, `html`, `css`, `txt`, and `md`.

These files are stored in `plugin.files` and can be accessed using their relative paths.

> **Note:** Only JavaScript and JSX files can be executed using `plugin.run()`. Other file types are stored as text and must be handled by your own code.

# Running Additional Scripts
Your plugin can contain multiple JavaScript or JSX files. You can organize them into folders to keep your project manageable.
```text
my-pack/
├── pack.json
├── plugin-icon.svg
├── README.md
├── runner.js
└── scripts/
    ├── main.js
    ├── settings.js
    └── helper.js
```

To execute all JavaScript and JSX files inside the `scripts/` folder, add this to `runner.js`:
```js
for (const path of Object.keys(plugin.files).sort()) {
    if (path.startsWith("scripts/") && /\.(js|jsx)$/.test(path)) {
        await plugin.run(path);
    }
}
```

This example retrieves all available plugin file paths, sorts them alphabetically, selects JavaScript and JSX files inside the `scripts/` directory, and executes them sequentially.

You can create as many folders and scripts as you need. Just remember to execute the files you want to run.

# Plugin API

Your main script and additional scripts receive a `plugin` object that provides several properties and functions:

- `plugin.files`: An object containing your plugin's text files, indexed by their relative paths.
- `plugin.run(path)`: Executes a JavaScript or JSX file from your plugin package.
- `plugin.addSettings(name, render)`: Registers a settings section for your plugin.
- `plugin.addSettingsComponent(name, component)`: Registers a React component in the plugin settings system.
- `plugin.loadCSS(path)`: Loads the CSS file into the web.

For example, to access a file:
```js
const readme = plugin.files["README.md"];
console.log(readme);
```

To execute another script:
```js
await plugin.run("scripts/main.js");
```

# Importing Modules
JSX files are transformed using Babel and support a limited set of imports.

Currently available imports:
```jsx
import React from "react";
import Slider from "@/components/md3/slider";
import MenuSelect from "@/components/md3/MenuSelect";
```

Other imports are not currently supported.

Regular `.js` files are executed directly and do not receive the same Babel module transformation.

# Publishing Your Plugin
Once your plugin is ready, you can publish it to the repository:

1. Push your plugin folder to your forked repository.
2. Make sure your plugin meets the requirements.
3. Create a Pull Request to the [ric-web-demo-plugins](https://github.com/Siwakornpc/ric-web-demo-plugins) repository.
4. Wait for your plugin to be reviewed.

During the submission process, the repository's GitHub Actions workflow verifies the publisher's ownership and assigns the publisher information.

If your plugin passes the review and ownership verification, your Pull Request can be merged, making the plugin available in the marketplace for other users to discover and install.
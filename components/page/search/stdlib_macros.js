/**
 * @returns {[string, {
 *     description: string,
 *     builtin: boolean
 * }][]}
 */

export default async function stdlib_macros() {
    const {
        default: init,
        get_stdlib_macro_names,
    } = await eval(
        'import("https://robot-is-chill.github.io/macrosia/pkg/glue.js")',
    );

    await init();

    const stdMacros = [];

    for (const entry of get_stdlib_macro_names()) {
        const [rawName, ...descriptionLines] = entry.split(/\r?\n/);
        const name = rawName?.trim();

        if (!name) continue;

        const descriptionLinesNID = descriptionLines.map(
            line => line.trim()
                .replace(/#\s*(\w+)/, "__$1__")
                .replace(/(\d+|n)\.{3}/, "$1. [Variadic]")
                .replace(/(\d+|n)\?/, "$1. [Optional]")
        );

        stdMacros.push([
            name.replace(/(^"|"$)/g, ""),
            {
                description: descriptionLinesNID.join("\n"),
                builtin: true,
            },
        ]);
    }

    stdMacros.push([
        "tiles",
        {
            description: "Searches the tile database and returns matching tile names, separated by `/`.\n\nArguments are search queries:\n- `name:<pattern>` fully matches the tile name using a regex.\n- `tiling:<mode>` matches the tiling mode.\n- `source:<string>` matches the sprite source.\n- `tag:<string>` matches a tag.\n\n__Arguments__\n1. [Variadic] The search queries",
            builtin: true,
        },
    ]);

    return stdMacros.sort();
}
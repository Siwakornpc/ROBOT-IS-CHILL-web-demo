The code editor was built without a preset editor library. It was crafted from a test page outside the project, before developing into a reusable component.

The editor includes custom syntax highlighting to make code easier to read, with brackets highlighted in different colors. This applies to Macrosia for Code, for Static and Renders (Combined).

The editor also includes a status bar which displays the execution and rendering information:
- In Macrosia, it shows the number of steps and the execution time.
- In Render, it shows the startup time and render time.

The status bar adapts to the available space. It collapses its contents when needed and becomes a three-dot button when space is limited.

When typing the name of a macro, flag, or variant, an autocomplete popup will appear, showing matching keywords from the API, built-ins, and custom macros. It displays up to 12 suggestions.

If a suggestion is a macro, it will also indicate whether it was created by a user or is built-in.

Use `key:Ctrl` + `key:Click` on a macro name to open that macro's search result. Doing the same on a variable takes you to its first assignment.

The **Split Screen** button is in the top-right corner. Its availability depends on the device, since split view is not needed on every screen.

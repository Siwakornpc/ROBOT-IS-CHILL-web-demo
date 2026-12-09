The code editor was built without a preset editor library. It started as a test web page and was developed into a reusable component.

The editor includes custom syntax highlighting to make code easier to read, with brackets highlighted in different colors. This is used for Macrosia code and render syntax.

The status bar displays execution and rendering information:
- In Macrosia, it shows the number of steps and the execution time.
- In Render, it shows the startup time and render time.

The status bar adapts to the available space. It collapses its contents when needed and becomes a three-dot button when space is limited.

Typing a macro, flag, or variant name opens an autocomplete list of matching keywords from the API, built-ins, and custom macros. The list shows up to 12 items. Macro suggestions indicate whether they are user-created or built-in.

Use `key:Ctrl` + `key:Click` on a macro name to open that macro's search result. Doing the same on a variable takes you to its first assignment.

The **Split Screen** button is in the top-right corner. Its availability depends on the device, since split view is not needed on every screen.

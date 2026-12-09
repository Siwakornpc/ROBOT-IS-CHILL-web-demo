> **Note:** The Render API implementation was vibe-coded and still needs review. It should eventually be replaced.

The fork is used for production and is intended to become an API. It was tested in a web app with Quart and then deployed on Render. This was my first time building this kind of integration.

Render is the slowest rendering option as startup takes around 16 to 30 seconds, and rendering an image takes at least 6 seconds. The service may spin down after 15 minutes without activity.

Render's autocomplete includes flags and variants; the Macrosia editor's autocomplete does not.

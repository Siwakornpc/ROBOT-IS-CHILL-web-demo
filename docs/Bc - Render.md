> **Note:** The Render API implementation was vibe-coded and still needs review. It should eventually be replaced.

The fork is used for production and is intended to become an API. It was tested in a web app with Quart and then deployed on Render. This was my first time building this kind of integration.

The fork is used during and for production, and is intended to become and API. It was tested in a wep app with Quart, and then was put inside [Render.com](https://render.com). This is my first time doing this.

Render is the slowest rendering option as startup takes around 16 to 30 seconds, and rendering an image takes at least 6 seconds. The service may spin down after 15 minutes without activity.

Render is the slowest rendering option, as the startup takes around 30 seconds or up to minutes, rendering to about 6 seconds awaiting for the image, then return it in normal rendering time. The service may spin down after 15 minutes without activity.

Instead of making the service spin down, the Cloudfare worker is set up to ping inside the page `/health` for every 14 minutes, which keeps the rendering page stays alive.

Render's (RIC Render) autocomplete includes flags and variants; the Macrosia editor's autocomplete does not.

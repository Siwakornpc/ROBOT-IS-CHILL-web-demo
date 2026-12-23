Under Plugins page, you will see some plugins in the "Find Plugins" section, along with the "Installed" section.

Plugins marketplace is displayed through the [GitHub Repository](https://github.com/Siwakornpc/ric-web-demo-plugins), fetched through api and raw content, then display each plugins into the marketplace section that you can view & install it.

Inside the plugin pack, it should contain a JSON file to identify the plugin, and also be able to check for the main runner to run the plugin inside. It should ba able to install and run the plugin successfully, if the plugin is broken, it should be ignored and still show the rest of the other plugins.

To install a local plugin, choose its folder or upload a ZIP archive containing
the plugin files. The archive must include `pack.json` and the files referenced
by that manifest. ZIP archives can be up to 50 MB, with expanded contents
limited to 100 MB.


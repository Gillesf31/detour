# about-data-access

`aboutIsOn`, passed on from `about/domain` for the shell, which may not import a domain lib. `ABOUT_TEXT`, the About page's title and text as the publish wrote them from Directus, and `ABOUT_SHOWN`, whether the About page's addresses show it: the shell binds both, to `data/about.json` and flags.json in the browser and to the renderer's text on the server.

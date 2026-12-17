# MS & J Family Archive

An interactive, responsive genealogy archive for the Ismail–Rajab family. GitHub Pages hosts the complete published family dataset and application code.

## Open the family archive

Visit [the live family archive](https://mosorajab.github.io/ms-jfamilytree/). The tree opens automatically with Jahaan Ismail and Mohamed Sohail Rajab at the centre, with every family record available to browse and search. The current published archive contains 79 people, 132 relationships, three events, 14 notes and 12 research questions. The site and the published JSON are accessible to the public.

Drag or scroll to explore. Pinch or use the zoom buttons to change scale. Fit tree shows the visible branches. Back to MS & J returns to the couple. Select a portrait to open a profile, press / to search, or use Menu for research, the minimap and other sections.

Use the Family tree, Family members, Relationships, Stories & events and Research queue pages to explore the family history. Under Archive & backups, export the complete archive, make a redacted graph, import a snapshot and restore earlier browser-local versions.

The app initializes the browser database from `site-data/family-tree.json`. Individual edits, imports, photos and backups are saved to that browser. GitHub Pages is a static host, so browser edits do not automatically update the published JSON or sync across devices. To publish an updated family archive, replace `site-data/family-tree.json` with an updated full export, run the validation and commit/push the change. New visitors receive the updated dataset; returning visitors can import the updated full export, or export local edits before clearing their browser copy. Local runtime backups and exports are excluded from source control.

## Development

The site uses plain HTML, CSS and ES modules with no build dependencies. Serve the repository root with any local static HTTP server to develop it. For example:

```sh
python3 -m http.server 4175 --bind 127.0.0.1
```

Run `npm run build` to verify syntax and `npm test` to validate the published dataset and run model tests. GitHub Pages publishes the `main` branch root.

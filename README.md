# Ismail–Rajab Family Archive

An interactive, responsive family genealogy application built with native browser modules. GitHub Pages hosts the application code. The site opens with an import screen and no personal records.

## Open the archive

Visit [the archive site](https://mosorajab.github.io/ms-jfamilytree/). Import the family's private `family-tree.json` file or a full application export. The import is read locally by your browser and saved to its IndexedDB database. No family records or photographs are included in the repository and no archive data is transmitted to the site.

Use the Family tree, Family members, Relationships, Stories & events and Research queue pages to explore and maintain the archive. Under Archive & backups, you can export the complete archive, make a redacted graph, import a snapshot and restore earlier browser-local versions.

Each browser and device has its own independent archive. Keep complete JSON exports in a private location. Clearing site data, using private browsing or changing browsers can remove access to the current local copy. Share full exports only through a channel suitable for the family's private information. GitHub Pages serves the application publicly, and the browser application does not provide shared multi-user synchronization or authentication.

## Development

The site uses plain HTML, CSS and ES modules with no build dependencies. Serve the repository root with any local static HTTP server to develop it. For example:

```sh
python3 -m http.server 4175 --bind 127.0.0.1
```

Run `npm run build` to verify syntax and `npm test` to run the synthetic-data tests. GitHub Pages publishes the `main` branch root. All graph records used for testing are fictional.

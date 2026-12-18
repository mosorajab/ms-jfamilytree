# MS & J Family Archive

An interactive, responsive genealogy archive for the Ismail–Rajab family. GitHub Pages hosts the complete published family dataset and application code.

## Open the family archive

Visit [the live family archive](https://mosorajab.github.io/ms-jfamilytree/). The tree opens automatically with Jahaan Ismail and Mohamed Sohail Rajab at the centre, with every family record available to browse and search. The current published archive contains 79 people, 132 relationships, three events, 14 notes and 12 research questions. The site and the published JSON are accessible to the public.

Drag or scroll to explore. Pinch or use the zoom buttons to change scale. Fit tree shows the visible branches. The Home icon returns to the starting couple. Use the arrows to retrace your steps. On landscape phones the controls move to the left and profiles open on the right. On desktop, click the zoom percentage to return to 100%. Select a portrait to open a profile, press / to search, or use Menu for research, the minimap and other sections.

## Publish from a phone

Choose **Menu → Admin sign in** and enter the archive password. Select a person and use the pencil to edit them. Add people and relationships from Menu. **Publish changes** saves a single record to the public repository. Notes and photos will be publicly visible, including in earlier commits. Sign out when done. Sessions last 30 minutes and end when you reload.

The publisher checks the current version before every write. If another editor saved first, copy your draft, reload, sign back in and review the latest version before retrying. GitHub Pages rebuilds from main. Readers load the current GitHub snapshot and check for updates every 45 seconds while active. If the service is unavailable, the site can still open its deployed snapshot.

Archive & backups includes full and redacted exports and a link to the [change history](https://github.com/mosorajab/ms-jfamilytree/commits/main/site-data/family-tree.json). Older browser-only edits are available for download on the original browser. They remain separate from published data. To recover a published change, review and revert the relevant commit on GitHub.

## Development

The site uses plain HTML, CSS and ES modules. Run `npm ci --prefix admin` to install publisher dependencies for testing. Serve the repository root with any local static HTTP server to develop it. For example:

```sh
python3 -m http.server 4175 --bind 127.0.0.1
```

Run `npm run build` to verify syntax and `npm test` to validate the published dataset and run model tests. GitHub Pages publishes the `main` branch root.

## Publisher maintenance

The Vercel project ms-jfamilytree-publisher is deployed separately from Pages. Stage only api/archive.mjs, admin/*.mjs and src/model.mjs with their original relative paths, copy admin/package*.json to the staging root and create a public directory with an index.html. Set the function duration to 60 seconds. Deploy the staging directory to the existing project after testing. Keep production secrets out of the source tree.

ARCHIVE_KEY holds a repository-specific SSH deploy key. ARCHIVE_PASSWORD_HASH holds a random hex salt and a hex scrypt hash separated by a colon (N=131072, r=8, p=1, 32 bytes). Store both as sensitive production settings. To revoke publishing immediately remove the key in GitHub repository settings. When rotating credentials, retire obsolete Vercel deployments as well as updating production. The browser only holds a short-lived session in memory.

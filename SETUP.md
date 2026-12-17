# Marwan's GitHub profile

Use the files at the root of a public repository named `marwannofal` under the `marwannofal` account. Include the hidden `.github` directory and `.gitignore`. There is no Git history or remote in the ZIP.

## Preview and edit

Open [preview.html](preview.html) in a browser to switch between light, dark and both themes. The preview works offline. The cards use a 12-second loop. System reduced-motion preferences show the finished designs.

Use Node.js 24 with npm for changes. From the extracted folder, run

```sh
npm ci
npm run build
npm test
npm run preview
```

Open [the local preview](http://127.0.0.1:4173/) and stop the server with Ctrl+C. The server binds to localhost. To change the port in Bash, run `PORT=4180 npm run preview`.

Edit [profile/config.json](profile/config.json) and run `npm run render`. Refresh the browser to see changes. Run `npm run standalone` to export the portable `profile-preview.html` with every SVG embedded.

- The pixel name accepts up to eight ASCII letters, digits, spaces, dots, hyphens or underscores.
- The portrait crop uses fractional horizontal and vertical offsets. Size is a fraction of the shorter photo dimension. The photograph itself is included in the repository. Review it and your public contact details before publishing.
- The log entries are personal notes with literal dates such as “today”. Update these when your focus changes. The seven-character hashes come from the message text.
- Use up to 16 tools, four repositories and four links. Use Simple Icons slugs for logos. The renderer supplies line icons when a logo is missing.
- Include two or three short tags per project. Each project and contact card has a separate link in the README.
- Each theme has five square colours from empty to full. The portrait interpolates seven foreground shades from that ramp.

## Live data

The shipped preview has labeled sample data. The first successful workflow fetch replaces it. For local live data, supply `GITHUB_TOKEN` through your shell environment and run `npm run build`. The fetcher leaves the previous snapshot untouched when the token is absent. Rendering uses samples only when no matching snapshot exists. The cache stays in the ignored `profile/data/` directory.

Commits, PRs and issues cover GitHub's contribution window. Stars, repositories, followers and language sizes are snapshots. The repository totals cover public, owned, non-fork repositories. Language shares use bytes and largest-remainder rounding. The longest streak covers the displayed calendar. The current streak may end yesterday if today has no activity yet.

## Automation

After you push, **Actions → Update GitHub Profile Cards → Run workflow** triggers a manual refresh. Scheduled refreshes run at 06:00 UTC daily. Changes under `profile/` also trigger a run, excluding generated cards. GitHub Actions uses the built-in token. Repository settings and branch rules must allow workflow writes for automatic commits.

The workflow installs locked dependencies, fetches, renders and runs the tests. It stages only the cards, preview and README. It commits and pushes only if those files changed. Local scripts do not run Git commands.

The JetBrains Mono license is in [profile/JetBrains-Mono-LICENSE.txt](profile/JetBrains-Mono-LICENSE.txt).

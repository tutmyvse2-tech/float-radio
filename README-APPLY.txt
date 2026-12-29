FLOAT RADIO — FINAL GITHUB UPDATE

This is an overlay archive of modified project files, not a full repository copy.
It combines the earlier x-default/SEO update with the stream-probe/cache optimization and the latest false-unavailable-indicator fix.

APPLY
1. Back up your full repository or make a working branch.
2. Extract this ZIP at the repository root, preserving the paths (index.html, seo/..., src/...).
3. Review the replaced files and run the project checks before applying your changes to GitHub.

LATEST FIX
A successful real playback now overrides a stale failed background probe, including the race where the older probe finishes afterward. The currently playing station is excluded from saved-list diagnostics and never shows a stale unavailable icon. Failure wording now explains that the check could not confirm availability rather than asserting the stream is unavailable.

CONTENTS
- 13 x-default/SEO files from the earlier update.
- 10 stream-probe/cache source and regression-test files.
- MANIFEST.txt lists every included project file and SHA-256 digest.

NOT INCLUDED
- node_modules, build output, generated public/catalogue-search.json, secrets, or unrelated project files.
- This archive does not perform a commit, push, or deploy.

VALIDATION IN THIS WORKSPACE
- TypeScript lint passed: npm run lint -- --pretty false.
- Stream probe policy, home-navigation and app-viewport checks passed.
- A full Vite production build cannot complete in this workspace snapshot because src/assets/images/ is absent (hero and mood imports cannot resolve).

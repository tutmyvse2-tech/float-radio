FLOAT RADIO — FINAL GITHUB UPDATE

This is an overlay archive containing modified project files only, not a full copy of the repository.
It combines the previously prepared x-default/SEO updates with the latest stream-probe/cache optimization.

APPLY
1. Make a backup or create a working branch in your full repository.
2. Extract this ZIP at the repository root, preserving the paths (index.html, seo/..., src/...).
3. Review the replaced files and run the project checks before uploading your changes to GitHub.

CONTENTS
- 13 x-default/SEO files from the earlier update.
- 9 stream-probe/cache source and regression-test files.
- MANIFEST.txt lists every included project file and its SHA-256 digest.

NOT INCLUDED
- node_modules, build output, generated public/catalogue-search.json, secrets, or unrelated project files.
- This archive does not perform a commit, push, or deploy.

VALIDATION IN THIS WORKSPACE
- TypeScript lint passed: npm run lint -- --pretty false.
- Stream probe policy, home-navigation, app-viewport, saved-catalogue, and country-navigation checks passed.
- A full Vite production build could not complete in this workspace snapshot because src/assets/images/ is absent (hero and mood image imports cannot resolve).

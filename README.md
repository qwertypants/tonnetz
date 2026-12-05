# Tonnetz

A mobile-first chord explorer. Tap a triangle to hear its chord and see its notes on piano and guitar. Drag chords into the temporary tray, then tap to hear them again. The plus button also collects the selected chord without dragging.

The layout contains all 12 major and 12 minor triads. Guitar highlights are chord tones across standard tuning, not a prescribed fingering. Sound is synthesized locally using Web Audio. The tray clears on reload.

## Development

Requires Node.js 22.12+ or 24+.

```sh
npm ci
npm run dev
```

Open http://localhost:5189/tonnetz/.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

## GitHub Pages

Repository: https://github.com/qwertypants/tonnetz

The Vite base is `/tonnetz/`. The Pages workflow runs music tests, TypeScript/build, Chromium mobile/desktop interaction tests, and dependency audit before deployment. Pull requests run checks only. Pushes to `main` and manual workflow runs deploy the built `dist` artifact.

For the first deployment, set repository **Settings → Pages → Source → GitHub Actions**, then push the reviewed local changes to `main`. The expected site URL is https://qwertypants.github.io/tonnetz/. No domain, secrets, or backend is required.

Deployment follows the [Vite Pages guide](https://vite.dev/guide/static-deploy#github-pages) and [GitHub custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

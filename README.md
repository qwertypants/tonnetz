# Tonnetz

A mobile-first chord explorer. Tap a triangle to hear its chord and see its notes on piano and guitar. Drag chords into the temporary tray, then tap to hear them again. The plus button also collects the selected chord without dragging.

The layout contains all 12 major and 12 minor triads. One shared position slider updates both instruments together. Choose All, Low, Middle, or High. The piano keeps a fixed C3–B6 view; the guitar keeps its full fretboard. Focused voicings stand out while other matching notes remain visible in softer colors. Low pairs piano octave 3 with guitar frets 0–4, Middle pairs octave 4 with frets 3–7, and High pairs octave 5 with frets 8–12. These are visual position choices, not equivalent sounding registers across instruments. Guitar focus marks three adjacent strings; × means skip that string for the focused chord and 0 means play it open. The slider stays selected as you explore. Playback keeps its existing register. Sound is synthesized locally using Web Audio. The tray clears on reload.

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

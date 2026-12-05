# Tonnetz

A mobile-first chord explorer. Tap a triangle to hear its chord and see its notes on piano and guitar. Drag chords into the temporary tray, then tap to hear them again. The plus button also collects the selected chord without dragging.

The layout contains all 12 major and 12 minor triads. One shared position control updates both instruments together. Compact screens put the position slider in a thin vertical strip on the left; larger screens keep the horizontal slider. Choose All, Low, Middle, or High. The piano keeps a fixed C3–B6 view; the guitar keeps its full fretboard. Focused voicings stand out while other matching notes remain visible in softer colors. Low pairs piano octave 3 with guitar frets 0–4, Middle pairs octave 4 with frets 3–7, and High pairs octave 5 with frets 8–12. The piano and guitar use different voicings. Choose Piano or Guitar under Play to hear the exact highlighted notes for that instrument. Changing the position or playback instrument immediately auditions the selected chord; subsequent chord taps and tray replay use the current choice. All mode uses the low-position voicing for playback. Guitar focus marks three adjacent strings; × means skip that string for the focused chord and 0 means play it open. The slider stays selected as you explore. Sound is synthesized locally using Web Audio. The tray clears on reload.

Small or short screens use a compact playing area with a thin vertical position slider on the left, the complete Tonnetz above both instrument diagrams, and instructions under Help. The vertical slider is half the viewport height and stays centered on the left while scrolling. The slider moves from All at the bottom through Low and Middle to High at the top. It changes the highlighted position on both instruments and retains the chosen focus across screen sizes. The full piano and fretboard stay visible without horizontal panning. Short screens can scroll vertically to preserve readable controls. Playback follows the chosen instrument and position.

## Install and play offline

Open Tonnetz while online and use your browser's install action. On iPhone or iPad, open the browser's share menu and choose **Add to Home Screen**.

Open the installed app online once so it can finish downloading. After that, you can reopen Tonnetz offline and play both instruments. The tray clears on reload. Updates download while you're online and take effect after you close all open Tonnetz tabs and windows. Clearing site data will require another online load.

The bundled fonts use the SIL Open Font License. [DM Sans license](public/fonts/DM-Sans-OFL.txt) · [Manrope license](public/fonts/Manrope-OFL.txt)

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
npm run test:pwa
```

The PWA test serves the production `dist` build. To try installation and offline use locally, run `npm run build` and `npx vite preview`, then open http://localhost:4173/tonnetz/.

## GitHub Pages

Repository: https://github.com/qwertypants/tonnetz

The Vite base is `/tonnetz/`. The Pages workflow runs music tests, TypeScript/build, Chromium mobile/desktop interaction tests, production PWA tests, and dependency audit before deployment. Pull requests run checks only. Pushes to `main` and manual workflow runs deploy the built `dist` artifact.

For the first deployment, set repository **Settings → Pages → Source → GitHub Actions**, then push the reviewed local changes to `main`. The expected site URL is https://qwertypants.github.io/tonnetz/. No domain, secrets, or backend is required.

Deployment follows the [Vite Pages guide](https://vite.dev/guide/static-deploy#github-pages) and [GitHub custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

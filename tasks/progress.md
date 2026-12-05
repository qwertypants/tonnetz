# Execution record: tasks/plan.md

- User approved execution with subagents on December 5, 2026.
- Task 1 delegated to viewport_tests; read-only layout assessment delegated separately.
- Ruling: keep this execution in the current checkout with sequential file ownership, since tasks depend on shared layout tests and the user did not request separate checkouts. Preserve unrelated `.ignore`.
- Ruling: use the confirmed intent in tasks/plan.md as the specification. No separate spec document or commit is necessary for this scoped implementation.
- Verification pending; no application changes yet.
- Task 1 baseline: 5 portrait geometry tests failed as expected; minimum empty page ~820px tall, focused populated page ~919px against 640px available. Build passed. Baseline images: `/tmp/tonnetz-layout/baseline-{desktop-empty,minimum-empty,minimum-overflow-focused}.png`.
- Task 2 released after baseline capture. Source changes owned by compact_layout; test changes owned by viewport_tests.
- Task 1 review: corrected actual tray scroll-container detection, required-element visibility/count checks, child containment and 44px target coverage. Independent review found no remaining blocking test issues.
- Task 2: compact normal-flow 44px rail, grouped focus captions, larger SVG labels, stable 100px tray, and separate 44px replay/remove controls. Only `src/style.css` and `src/Instruments.tsx` changed in application source.
- Ruling: natural content sizing plus measured geometry satisfies the viewport budget without forcing a fixed viewport-height wrapper. This preserves scrolling for smaller viewports, large text, and audio errors.
- Updated old compact tests that asserted a viewport-fixed half-height slider; now assert playing-area containment, usable slider dimensions, and normal-flow scrolling.
- Final source review found no blocking issues. Desktop first 900px matched baseline exactly. Help, keyboard focus, horizontal tray scroll/replay/removal, drag, below-minimum scrolling and audio-error visibility were checked.
- Final checks after compact-header wrapping fix: `npm run test:browser` 29 passed, 5 intentional desktop duplicate skips; `npm test` 9 passed; `npm run build` passed; `git diff --check` clean.
- Portrait evidence: all five target usable viewports, 36 states each (180 total), no document overflow, clipping or overlap. Final minimum document360×640; header45px and footer bottom637.39px. Scoped header review passed. Synthetic200% HTML text wraps header with no horizontal overflow and scrolls normally (document360×841); the narrow rail caption remains cramped under that synthetic stress.
- Evidence directory: `/tmp/tonnetz-phone-20261205/`; native-scale screenshots include `verify-360x640-populated.png`, `verify-414x896-focused.png`, and desktop/landscape variants. Per-state geometry JSON is also attached to Playwright test results.
- Limitations: browser emulation only; no physical phone/native toolbar or native browser zoom verification. Full 48-key keyboard labels remain small; exact focused notes are repeated at10px in a caption. Synthetic enlarged HTML text was tested separately; it is not native browser zoom.
- No commits, pushes, or deployment. Unrelated `.ignore` preserved.

## Duo correction

- User reported desktop-sized stacked composition on Duo and explicitly requires all UI on one screen.
- Reproduced at inferred849×574 usable CSS viewport: document height1409px. Root cause is compact styling guarded by width<=600 or height<=500, missing wide/short viewport.
- Ruling: adapt desktop/tablet composition as required. The user's new one-screen requirement supersedes the previous preserve-desktop-layout restriction.
- Delegated source and regression test ownership to duo_adaptive. Existing uncommitted phone work and unrelated `.ignore` remain preserved.

- Duo fix completed. Screen rules now apply at all heights; wide screens use map/instruments side by side. Map/diagram sizing subtracts safe-area insets, and short landscapes use a single tray row with decorative footer omitted.
- Added20 viewport/safe-area entries including width/height boundaries, expanded desktops, and667×375 with simulated34px bottom inset. Each entry exercises36 musical/tray/focus states; wide cases also run in both mobile and desktop browser contexts.
- Agent verification:57 browser tests passed,7 intentional duplicate-phone skips,9 unit tests passed, build and diff checks passed. Reviewer inspected Duo/short landscape screenshots without blocking issues; safe-area concern subsequently covered by regression and sizing correction.
- At849×574, document849×574 and tray bottom466.6px. At667×375 with34px bottom inset, tray bottom341px and document667×375. Evidence `/tmp/tonnetz-duo-20261205/native-849x574.png` and `release-final/`.
- User authorized commit and deploy. Established path is origin/main -> `.github/workflows/pages.yml` -> https://qwertypants.github.io/tonnetz/ . Local and origin/main were synchronized before scoped commit; dependency audit found0 vulnerabilities. Physical Duo verification still requires the user's device; screenshot-derived usable viewport is emulated.

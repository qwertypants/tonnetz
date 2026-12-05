# Phone layout tasks

Implementation completed with subagents. See `tasks/progress.md` for verification and limitations.

## Task 1: establish the viewport contract in browser coverage

**Description:** Extend the existing browser suite with a minimum usable portrait viewport and geometry checks that expose vertical overflow and overlap. Measure the current layout before changing styling.

**Acceptance criteria:**
- [x] At 360 × 640, checks measure document width and height and the bounds of the chord map, both diagrams, visible position control, selected-chord controls, and tray. Assert complete containment and no unintended overlap, not just Playwright visibility.
- [x] Cover empty, one-item, and overflowing trays, every focus position, and representative major, minor, and accidental chord names. Geometry checks do not scroll elements into view before measuring.
- [x] Record the initial failing fit measurements and preserve existing behavioral coverage.

**Verification:**
- [x] Run focused new layout tests through `npm run test:browser -- --grep "portrait layout"`; confirm failures identify actual overflow in the existing app.
- [x] Run `npm run build` to check test/configuration changes do not disrupt the app build.

**Dependencies:** None.

**Files likely touched:** `tests/explorer.spec.ts`, `playwright.config.ts` if a dedicated viewport project is needed.

**Estimated scope:** Small, 1–2 files.

## Task 2: fit the complete compact composition

**Description:** Rebalance compact spacing and available-height sizing while preserving the full chord lattice, both instrument diagrams, controls, and tray. Keep changes local to the existing compact layout and its necessary markup.

**Acceptance criteria:**
- [x] All required elements fit at 360 × 640 without document overflow, clipped SVGs, hidden functional controls, or unintended overlaps in Task 1 states. The overflowing tray remains a single horizontally scrollable row.
- [x] Preserve native-scale readability, 44px action hit areas, complete instrument diagrams, keyboard focus visibility, and clear major/minor selection. Rail geometry stays within the playing area.
- [x] Preserve musical state and interaction behavior. Below-minimum viewports, zoomed text, Help, and audio errors remain accessible through normal flow or deliberate overlays without clipped content.

**Verification:**
- [x] Run the focused portrait layout tests and existing exploration, touch/pointer slider, dragging, and keyboard tests.
- [x] Run `npm test` and `npm run build`.
- [x] Inspect 360 × 640 screenshots with empty and overflowing trays and focused captions visible.

**Dependencies:** Task 1.

**Files likely touched:** `src/style.css`, `src/App.tsx`, `src/Instruments.tsx` only if compact grouping or concise captions require markup changes.

**Estimated scope:** Medium, 1–3 files.

## Checkpoint: compact layout

- [x] Minimum portrait geometry passes and both diagrams are readable at native scale.
- [x] Core explore, keep, replay, remove, clear, and drag interactions work.
- [x] Review any compromise against the confirmed intent before expanding scope.

## Task 3: verify responsive balance and regressions

**Description:** Check the finished composition across the agreed portrait sizes, constrained browser heights, landscape, and desktop. Fix only issues introduced by this layout work.

**Acceptance criteria:**
- [x] Portrait fit passes at 360 × 640, 360 × 780, 390 × 680, 390 × 844, and 414 × 896. Screenshots show balanced spacing and readable labels in empty and populated states.
- [x] Landscape at 844 × 390, desktop at 1440 × 900, reduced motion, keyboard navigation, Help, and enlarged text remain usable without overlap or clipping. Check transitions across the 600px compact breakpoint.
- [x] Final report links screenshot evidence, records viewport measurements, and states whether an actual phone browser was checked.

**Verification:**
- [x] Run `npm test`, `npm run build`, and `npm run test:browser` after the final changes.
- [x] Inspect screenshots at native CSS scale for minimum portrait, representative larger portrait, landscape, and desktop. Compare desktop against a pre-change screenshot.
- [x] Exercise touch selection, slider adjustment, Keep, tray replay/removal, horizontal tray scrolling, and drag-to-tray. Actual phone unavailable; browser-height changes and native zoom remain unverified on physical hardware.

**Dependencies:** Task 2.

**Files likely touched:** `tests/explorer.spec.ts`, `src/style.css` for any verified layout corrections.

**Estimated scope:** Small, 1–2 files.

## Checkpoint: complete

- [x] All acceptance criteria met and required checks pass.
- [x] Layout evidence reviewed; limitations stated plainly.
- [x] Unrelated work preserved. No push or pull request without user instruction.

## Task 4: adaptive Duo and wide-screen fit

- [x] Capture a failing reproduction at849×574 before editing.
- [x] Adapt composition to width and height, keeping map, both instruments, controls, and populated tray on one screen.
- [x] Verify new wide/short matrix plus existing phone tests; inspect screenshots and interactive behavior.
- [x] Run unit tests, production build, and full browser suite; record physical-device limitations.

Dependencies: completed phone layout. Files: src/style.css and tests/explorer.spec.ts, minimal component markup only if required.

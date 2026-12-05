# Compact mobile layout implementation plan

**Goal:** Give the Tonnetz and complete instrument diagrams most of the usable small-screen area, with the instrument position slider in a thin strip on the left.

**Corrected design:** The left strip changes the highlighted position on both instruments. It is not a volume control. The upper region contains the Tonnetz; the lower region contains the full piano and guitar. Preserve both instrument ranges. Playback now follows the chosen Piano or Guitar voicing at the selected position, as requested in the subsequent audio update.

**Architecture:** App owns shared position state. Instruments receives the position and its change callback, retaining the horizontal desktop slider. The compact layout shows a vertical position rail with the same All, Low, Middle, and High choices. CSS hides the inactive control from focus and the accessibility tree.

**Scope:** Implemented on `feature/compact-mobile-layout`. Commit and deployment through the established main workflow were subsequently requested. Preserve unrelated work.

## Task 1: Compact playing area

- [x] Replace the large mobile intro with a compact header and accessible Help disclosure.
- [x] Activate the compact layout at widths up to 600px or heights up to 500px.
- [x] Reserve a 40px left column and stack the Tonnetz and instruments to its right.
- [x] Keep all 24 chord triangles, the chord summary, and the add action.
- [x] Preserve tray behavior and use vertical scrolling on short screens instead of clipping content.

## Task 2: Instrument position rail

- [x] Use a native vertical range input in the left strip. Its track is half the viewport height, fixed vertically at the center of the screen while scrolling. Bottom to top is All, Low, Middle, High.
- [x] Expose the current position as text and an accessible value, with keyboard and direct touch support.
- [x] Control both instruments from shared state, preserving the selected position across chord changes, rotation, and desktop/mobile transitions.
- [x] Remove the compact Position menu and the added volume control and audio gain code.
- [x] Keep the horizontal position slider in the spacious desktop presentation.

## Task 3: Full instruments

- [x] Preserve piano C3–B6 and all six guitar strings and frets 0–12.
- [x] Fit complete SVG diagrams proportionally without horizontal panning.
- [x] Retain focused voicings, context notes, and explanatory captions.

## Task 4: Verification

- [x] Check 320×568, 375×667, 390×844, 667×375, and desktop layouts.
- [x] Verify no horizontal overflow or overlap between rail and diagrams.
- [x] Verify exact highlighted piano keys and guitar voicings for all four positions, direct touch/pointer input, keyboard controls, and focus persistence across sizes.
- [x] Verify chord playback, add, drag, replay, remove, clear, and reduced motion.
- [x] Run music tests, production build, and Chromium browser tests.
- [ ] Verify physical iPhone touch, safe areas with expanding browser chrome, and speaker playback.

## Current evidence

- `npm test`: 9 passed.
- `npm run build`: passed.
- `npm run test:browser`: 24 passed.
- Corrected mobile screenshot: `/tmp/tonnetz-layout/position-rail-390.png`.
- Piano/Guitar buttons choose the playback voicing. Chord taps, slider changes, and tray replay use exact MIDI pitches from that instrument. All uses the low-position voicing.
- Real Web Audio frequency and signal checks pass for both instruments at every focus position, including immediate slider audition and tray replay. Physical speaker listening remains unverified.
- Previous WebKit layout checks covered the earlier layout. Physical-device verification remains outstanding; the local WebKit pointer automation previously injected incorrect coordinates.
- Release scope includes the UI, playback, tests, README, and this plan. Unrelated `.ignore` is preserved.

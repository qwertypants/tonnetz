# Implementation plan: phone layout above the fold

## Confirmed intent

Optimize Tonnetz for typical phones in portrait. Keep the chord map, piano and guitar diagrams, position and playback controls, and progression tray visible together without page scrolling. Preserve the current visual style, readable labels, and usable touch targets. New musical features, audio changes, and desktop redesign are outside scope. The user confirmed this intent on December 5, 2026. The user approved execution with subagents. Implementation and verification are recorded in `tasks/progress.md`.

## Viewport contract

- Minimum device baseline: 360 × 800 CSS pixels. November 2026 worldwide mobile data lists this among common sizes: https://gs.statcounter.com/screen-resolution-stats/mobile/worldwide/ . This is population data, not analytics for this app.
- Minimum usable page viewport: 360 × 640 CSS pixels. The 160-pixel allowance for browser controls is a design budget, not a measured universal browser-toolbar height.
- Additional portrait checks: 360 × 780, 390 × 844, and 414 × 896 usable CSS pixels. Also check a 390 × 680 constrained viewport.
- Check landscape at 844 × 390 for accessibility and overlap; the no-page-scroll guarantee applies to portrait at or above the minimum usable viewport.
- Below this minimum, or with enlarged text, allow normal document scrolling instead of clipping content or disabling zoom.

## Current structure

`src/App.tsx` owns the header, explorer, selected-chord controls, tray, and footer. `src/Instruments.tsx` owns both diagrams and optional focus captions. `src/style.css` switches to a compact layout at widths up to 600px or heights up to 500px. That layout hides the promotional intro, uses a fixed vertical position rail, stacks both instruments, and leaves the tray and footer in document flow. The rail uses half the viewport height without reference to neighboring content.

`tests/explorer.spec.ts` covers exploration, collection, dragging, position selection, keyboard operation, and audio signal generation. Existing checks for horizontal overflow do not prove vertical fit. `playwright.config.ts` runs mobile Chromium emulation and desktop Chromium on port 5189.

## Design decisions

- Retain the compact vertical stack and position rail. First reclaim repeated margins, oversized empty-state space, and repeated explanatory copy. Avoid scaling the entire interface, hiding an instrument behind tabs, or cropping the chord lattice.
- Keep the compact composition within the measured available-height budget, retaining safe-area padding. Keep it in normal flow, with sensible content minima; do not hide overflow to manufacture a passing result.
- Align the rail to the playable area rather than the center of the entire browser viewport. Its slider must stay clear of the header and tray.
- Keep the selected chord, tone names, Keep action, and playback selector compact and visually grouped. Both complete instrument diagrams remain visible, including their labels and active-note markings.
- Keep the tray a bounded single row in empty and populated states. Retain horizontal scrolling for a long progression, with replay, remove, and clear reachable. Horizontal scrolling inside the tray is allowed; document scrolling in the target portrait viewports is not.
- Preserve the brand, Help access, colors, type families, major/minor distinction, and current motion behavior. Decorative or repeated prose may be shortened; functional labels and state information remain available. The already-hidden mobile intro stays hidden.
- Use 44 × 44 CSS-pixel hit areas for standard action buttons and at least 44px slider cross-axis space. Inspect SVG chord targets and label legibility separately; do not claim that tiny SVG labels become readable merely because the container fits.
- Keep changes scoped to compact layouts. Existing desktop spacing and behavior remain the regression reference.

## Tasks and order

Detailed acceptance criteria and verification are in `tasks/todo.md`.

1. Establish layout measurements and regression coverage.
2. Fit the complete compact composition to the viewport budget.
3. Verify visual balance and interaction across layout states.

Implementation tasks are sequential because they share the layout contract. The user requested subagents; test coverage, layout implementation, and independent reviews were delegated with explicit file ownership.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Focus captions or long chord names increase height | Exercise every position with major and minor chords, including a long accidental name. |
| Populated tray or Clear control increases tray height | Test empty, one-item, and overflowing progressions with stable tray geometry. |
| Fixed rail or sticky dragging tray overlaps content | Measure bounding boxes and test actual pointer/touch dragging. |
| Fit achieved by making diagrams unreadable | Review screenshots at native CSS scale and reject clipping, unreadable labels, or unusable chord targets. Rebalance spacing before shrinking diagrams. |
| Browser bars and safe areas differ across devices | Use dynamic viewport sizing, constrained viewport tests, and an actual phone browser check when available. Emulation alone is not physical-device proof. |
| Large text or an error cannot fit within the budget | Preserve readable text and normal scrolling in exceptional states; errors must never be clipped. |
| Familiar test port belongs to another checkout | Confirm port ownership before tests and use a free port with matching configuration if needed. |

## Completion evidence

Run `npm test`, `npm run build`, and `npm run test:browser`. Inspect native-scale screenshots of the minimum viewport and representative larger phones, in empty and populated states. Record measured document dimensions and bounding boxes in the implementation handoff, distinguish automated emulation from physical-device checks, and report any unresolved visual compromises. The user subsequently requested commit and deployment; use the existing main-to-GitHub-Pages workflow and verify the exact deployed revision.

## Open questions

None blocking planning. The implementer must validate that the proposed composition fits while keeping SVG labels readable; this is not established by source inspection.

## Duo correction, December 5

The user's Duo screenshot exposes a viewport outside the original narrow-phone contract. At an inferred849×574 usable CSS viewport, the desktop stack measures1409px tall. Extend the fit contract to wide/short screens using available width and height, not device names. The earlier restriction against desktop layout changes is superseded where needed to fit the complete UI on one screen.

Use compact headers and a side-by-side map/instrument composition when width permits. Keep the full map, both diagrams, position/playback controls, and tray visible, including focused and populated states. Retain natural scrolling for enlarged text and smaller-than-supported dimensions; never clip the root to hide overflow. Test849×574 and nearby widths/heights, landscape667×375 and844×390, typical tablet/desktop viewports, and the existing phone matrix. The inferred screenshot viewport is a reproduction target, not confirmed physical-device dimensions.

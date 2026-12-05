# Tonnetz

Confirmed intent: a mobile-first clickable Tonnetz, synchronized piano and guitar notes, and a temporary progression tray. Tap a triangle to play, drag it to collect, tap a collected chord to replay. No playlists or persistent library.

A single React screen uses an SVG triangular lattice with all 12 major and 12 minor triads. By default the piano shows pitch classes across two octaves, and the standard-tuning guitar shows chord tones across 12 frets. Optional independent Focus selectors highlight a root-position piano triad in octave 3, 4, or 5, or a compact guitar triad on three adjacent strings within frets 0–4, 3–7, 5–9, or 8–12. Guitar voicings include every chord tone exactly once, use one note per string, and span at most three frets between fretted notes. Unused strings are marked ×. The diagrams change while audio keeps its existing register. Focus selections last until changed or reloaded. Audio uses equal-tempered triads and a locally synthesized soft plucked tone. No provider, account, or external API.

The tray stays in the document flow, moving into reach while a drag is active. The tray lives in memory and clears on reload. Users can remove individual chords, clear the tray, and add the selected chord with a button as an alternative to dragging. Repeated chords are allowed.

Motion scope: coordinated entrance for every page region and lattice tile; brief selection and collection responses; tray items enter and leave. No navigation or continuous decorative animation. GSAP owns motion and cleanup; reduced motion skips movement and reaches the same visible state.

Build order: music model and audio; touch-first layout and instruments; tray interaction and motion; music and browser checks at mobile and desktop sizes. Verify all lattice triangles against their chord notes, all 24 triads, touch drag, keyboard access, repeated playback, tray clearing, reduced motion, and build output.

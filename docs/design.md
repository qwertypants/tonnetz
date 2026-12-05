# Tonnetz

Confirmed intent: a mobile-first clickable Tonnetz, synchronized piano and guitar notes, and a temporary progression tray. Tap a triangle to play, drag it to collect, tap a collected chord to replay. No playlists or persistent library.

A single React screen uses an SVG triangular lattice with all 12 major and 12 minor triads. The piano shows pitch classes across two octaves; the standard-tuning guitar shows chord tones across 12 frets, not a prescribed fingering. Audio uses equal-tempered triads and a locally synthesized soft plucked tone. No provider, account, or external API.

The tray stays in the document flow, moving into reach while a drag is active. The tray lives in memory and clears on reload. Users can remove individual chords, clear the tray, and add the selected chord with a button as an alternative to dragging. Repeated chords are allowed.

Motion scope: coordinated entrance for every page region and lattice tile; brief selection and collection responses; tray items enter and leave. No navigation or continuous decorative animation. GSAP owns motion and cleanup; reduced motion skips movement and reaches the same visible state.

Build order: music model and audio; touch-first layout and instruments; tray interaction and motion; music and browser checks at mobile and desktop sizes. Verify all lattice triangles against their chord notes, all 24 triads, touch drag, keyboard access, repeated playback, tray clearing, reduced motion, and build output.

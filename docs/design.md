# Tonnetz

Confirmed intent: a mobile-first clickable Tonnetz, synchronized piano and guitar notes, and a temporary progression tray. Tap a triangle to play, drag it to collect, tap a collected chord to replay. No playlists or persistent library.

A single React screen uses an SVG triangular lattice with all 12 major and 12 minor triads. A shared native range slider controls All / Low / Middle / High visual focus on both instruments. The keyboard stays fixed at C3–B6 and retains all chord-tone highlights; the fretboard likewise keeps all matching notes visible. Other positions use subdued colors, while the focused voicing stays bright. Low maps piano octave 3 to guitar frets 0–4, Middle maps octave 4 to frets 3–7, and High maps octave 5 to frets 8–12. This pairs visual positions, not equal pitches between instruments. Guitar voicings include every chord tone exactly once, use one note per string on three adjacent strings, and span at most three frets between fretted notes. Strings unused by the focused voicing are marked ×. Audio keeps its existing register. The slider value lasts until changed or reloaded. Audio uses equal-tempered triads and a locally synthesized soft plucked tone. No provider, account, or external API.

The tray stays in the document flow, moving into reach while a drag is active. The tray lives in memory and clears on reload. Users can remove individual chords, clear the tray, and add the selected chord with a button as an alternative to dragging. Repeated chords are allowed.

Motion scope: coordinated entrance for every page region and lattice tile; brief selection and collection responses; tray items enter and leave. No navigation or continuous decorative animation. GSAP owns motion and cleanup; reduced motion skips movement and reaches the same visible state.

Build order: music model and audio; touch-first layout and instruments; tray interaction and motion; music and browser checks at mobile and desktop sizes. Verify all lattice triangles against their chord notes, all 24 triads, touch drag, keyboard access, repeated playback, tray clearing, reduced motion, and build output.

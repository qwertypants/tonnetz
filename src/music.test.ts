import { focusStops, guitarVoicing, pianoVoicing } from "./voicings";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chordId,
  chordNoteName,
  chordTone,
  guitarTuning,
  midiNotes,
  mod,
  pitchClasses,
  tiles,
} from "./music";
test("lattice contains exactly the twelve major and twelve minor chords", () => {
  assert.equal(new Set(tiles.map((t) => chordId(t.chord))).size, 24);
  for (const quality of ["major", "minor"])
    assert.deepEqual(
      tiles
        .filter((t) => t.chord.quality === quality)
        .map((t) => t.chord.root)
        .sort((a, b) => a - b),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    );
});
test("each triangle vertex is a tone of its labeled chord", () => {
  for (const tile of tiles)
    assert.deepEqual(
      tile.vertices.map((p) => p.pitch).sort((a, b) => a - b),
      pitchClasses(tile.chord).sort((a, b) => a - b),
    );
});
test("C major and A minor sound in the intended register", () => {
  assert.deepEqual(midiNotes({ root: 0, quality: "major" }), [48, 52, 55]);
  assert.deepEqual(midiNotes({ root: 9, quality: "minor" }), [57, 60, 64]);
});
test("standard guitar tuning and literal C major fret positions", () => {
  assert.deepEqual(guitarTuning, [64, 59, 55, 50, 45, 40]);
  const c = { root: 0, quality: "major" } as const;
  assert.deepEqual(
    Array.from({ length: 13 }, (_, f) => f).filter((f) => chordTone(c, 40 + f)),
    [0, 3, 8, 12],
  );
});

test("chord note names use the correct third and fifth spellings", () => {
  assert.deepEqual(
    [1, 4, 8].map((p) => chordNoteName({ root: 1, quality: "minor" }, p)),
    ["C♯", "E", "G♯"],
  );
  assert.deepEqual(
    [6, 10, 1].map((p) => chordNoteName({ root: 6, quality: "major" }, p)),
    ["F♯", "A♯", "C♯"],
  );
  assert.deepEqual(
    [3, 6, 10].map((p) => chordNoteName({ root: 3, quality: "minor" }, p)),
    ["E♭", "G♭", "B♭"],
  );
});

test("piano focus gives three exact keys in the chosen register", () => {
  assert.deepEqual(
    pianoVoicing({ root: 0, quality: "major" }, 4),
    [60, 64, 67],
  );
  assert.deepEqual(
    pianoVoicing({ root: 9, quality: "minor" }, 3),
    [57, 60, 64],
  );
  assert.deepEqual(
    pianoVoicing({ root: 11, quality: "major" }, 5),
    [83, 87, 90],
  );
});
test("guitar focus gives the familiar C triads at open and middle positions", () => {
  assert.deepEqual(
    guitarVoicing({ root: 0, quality: "major" }, { min: 0, max: 4 }),
    [
      { string: 0, fret: 0, midi: 64 },
      { string: 1, fret: 1, midi: 60 },
      { string: 2, fret: 0, midi: 55 },
    ],
  );
  assert.deepEqual(
    guitarVoicing({ root: 0, quality: "major" }, { min: 3, max: 7 }),
    [
      { string: 0, fret: 3, midi: 67 },
      { string: 1, fret: 5, midi: 64 },
      { string: 2, fret: 5, midi: 60 },
    ],
  );
});
test("every chord has a complete, compact, three-string voicing in every offered range", () => {
  for (const tile of tiles)
    for (const option of focusStops) {
      if (option.kind === "all") continue;
      const positions = guitarVoicing(tile.chord, option.range);
      assert.equal(
        positions.length,
        3,
        `${chordId(tile.chord)} ${option.label}`,
      );
      assert.deepEqual(
        positions.map((p) => mod(p.midi)).sort((a, b) => a - b),
        pitchClasses(tile.chord).sort((a, b) => a - b),
      );
      assert.equal(new Set(positions.map((p) => p.string)).size, 3);
      assert.equal(positions[2].string - positions[0].string, 2);
      for (const p of positions) {
        assert.ok(p.fret >= option.range.min && p.fret <= option.range.max);
        assert.equal(p.midi, guitarTuning[p.string] + p.fret);
      }
      const fretted = positions.filter((p) => p.fret > 0).map((p) => p.fret);
      assert.ok(
        !fretted.length || Math.max(...fretted) - Math.min(...fretted) <= 3,
      );
    }
});

test("playback follows the exact piano or guitar voicing at every position", async () => {
  const { playbackNotes } = await import("./voicings");
  const chord = { root: 0, quality: "major" } as const;
  const piano = [
    [48, 52, 55],
    [48, 52, 55],
    [60, 64, 67],
    [72, 76, 79],
  ];
  const guitar = [
    [64, 60, 55],
    [64, 60, 55],
    [67, 64, 60],
    [72, 67, 64],
  ];
  for (const [index, focus] of focusStops.entries()) {
    assert.deepEqual(playbackNotes(chord, focus, "piano"), piano[index]);
    assert.deepEqual(playbackNotes(chord, focus, "guitar"), guitar[index]);
  }
});

test("diminished and seventh chords use their full interval sets", () => {
  const cases = [
    ["diminished", [0, 3, 6]],
    ["dominant7", [0, 4, 7, 10]],
    ["major7", [0, 4, 7, 11]],
    ["minor7", [0, 3, 7, 10]],
  ] as const;
  const ids = new Set<string>();
  for (const [quality, intervals] of cases) {
    for (let root = 0; root < 12; root++) {
      const chord = { root, quality };
      ids.add(chordId(chord));
      const pitches = intervals.map((interval) => mod(root + interval));
      assert.deepEqual(pitchClasses(chord), pitches);
      for (const focus of focusStops) {
        if (focus.kind !== "position") continue;
        const positions = guitarVoicing(chord, focus.range);
        if (positions.length === 0) continue;
        assert.equal(new Set(positions.map(({ string }) => string)).size, intervals.length);
        assert.deepEqual(positions.map(({ midi }) => mod(midi)).sort(), [...pitches].sort());
      }
    }
  }
  assert.equal(ids.size, 48);
  assert.equal(chordNoteName({ root: 10, quality: "diminished" }, 4), "F♭");
});

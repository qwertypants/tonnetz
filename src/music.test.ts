import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chordId,
  chordNoteName,
  chordTone,
  guitarTuning,
  midiNotes,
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

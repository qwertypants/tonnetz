export const chordQualities = {
  major: { label: "major triad", suffix: "", intervals: [0, 4, 7] },
  minor: { label: "minor triad", suffix: "m", intervals: [0, 3, 7] },
  diminished: { label: "diminished triad", suffix: "dim", intervals: [0, 3, 6] },
  dominant7: { label: "dominant seventh", suffix: "7", intervals: [0, 4, 7, 10] },
  major7: { label: "major seventh", suffix: "maj7", intervals: [0, 4, 7, 11] },
  minor7: { label: "minor seventh", suffix: "m7", intervals: [0, 3, 7, 10] },
} as const;
export type Chord = { root: number; quality: keyof typeof chordQualities };
export type Point = { x: number; y: number; pitch: number };
export const mod = (n: number) => ((n % 12) + 12) % 12;
const names = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
export const noteName = (n: number) => names[mod(n)];
export const rootName = (c: Chord) =>
  (c.quality === "minor" || c.quality === "minor7" || c.quality === "diminished") && c.root === 1
    ? "C♯"
    : (c.quality === "minor" || c.quality === "minor7" || c.quality === "diminished") && c.root === 8
      ? "G♯"
      : noteName(c.root);
export const chordName = (c: Chord) =>
  `${rootName(c)}${chordQualities[c.quality].suffix}`;
export function chordNoteName(chord: Chord, pitch: number) {
  const letters = ["C", "D", "E", "F", "G", "A", "B"];
  const natural = [0, 2, 4, 5, 7, 9, 11];
  const tone = pitchClasses(chord).indexOf(mod(pitch));
  if (tone < 0) return noteName(pitch);
  const letter = (letters.indexOf(rootName(chord)[0]) + tone * 2) % 7;
  const delta = mod(pitch - natural[letter]);
  return letters[letter] + ((["", "♯", "𝄪"][delta] ?? (delta === 11 ? "♭" : "𝄫")));
}
export const chordId = (c: Chord) => `${c.root}-${c.quality}`;
export const midiNotes = (c: Chord) =>
  chordQualities[c.quality].intervals.map((interval) => 48 + c.root + interval);
export const pitchClasses = (c: Chord) => midiNotes(c).map(mod);
export const chordRoles = ["root", "third", "fifth", "seventh"] as const;
export const chordRole = (chord: Chord, pitch: number): (typeof chordRoles)[number] | undefined =>
  chordRoles[pitchClasses(chord).indexOf(mod(pitch))];
// Fifths run horizontally; major thirds run down and right.
export const point = (col: number, row: number): Point => ({
  x: 30 + col * 110 + row * 55,
  y: 28 + row * 95.26,
  pitch: mod(col * 7 + row * 4),
});
export const tiles = Array.from({ length: 12 }, (_, i) => {
  const col = i % 4,
    row = Math.floor(i / 4);
  const a = point(col, row),
    b = point(col + 1, row),
    c = point(col, row + 1),
    d = point(col + 1, row + 1);
  return [
    {
      chord: { root: a.pitch, quality: "major" } satisfies Chord,
      vertices: [a, b, c],
    },
    {
      chord: { root: c.pitch, quality: "minor" } satisfies Chord,
      vertices: [b, c, d],
    },
  ];
})
  .flat()
  .map((t) => ({
    ...t,
    x: t.vertices.reduce((n, p) => n + p.x, 0) / 3,
    y: t.vertices.reduce((n, p) => n + p.y, 0) / 3,
  }));
export const points = Array.from({ length: 20 }, (_, i) =>
  point(i % 5, Math.floor(i / 5)),
);
export const guitarTuning = [64, 59, 55, 50, 45, 40];
export const chordTone = (chord: Chord, midi: number) =>
  pitchClasses(chord).includes(mod(midi));

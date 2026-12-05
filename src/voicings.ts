import {
  chordNoteName,
  guitarTuning,
  midiNotes,
  mod,
  pitchClasses,
  type Chord,
} from "./music";

export const pianoOptions = [
  { value: "all", label: "All notes", octave: null },
  { value: "3", label: "Octave 3", octave: 3 },
  { value: "4", label: "Octave 4", octave: 4 },
  { value: "5", label: "Octave 5", octave: 5 },
];
export const guitarOptions = [
  { value: "all", label: "All notes", range: null },
  { value: "0", label: "Frets 0–4", range: { min: 0, max: 4 } },
  { value: "3", label: "Frets 3–7", range: { min: 3, max: 7 } },
  { value: "5", label: "Frets 5–9", range: { min: 5, max: 9 } },
  { value: "8", label: "Frets 8–12", range: { min: 8, max: 12 } },
];
export function pianoVoicing(chord: Chord, octave: number) {
  return midiNotes(chord).map((midi) => midi + (octave - 3) * 12);
}
export const noteWithOctave = (chord: Chord, midi: number) =>
  `${chordNoteName(chord, midi)}${Math.floor(midi / 12) - 1}`;
export type GuitarPosition = { string: number; fret: number; midi: number };
export function guitarVoicing(
  chord: Chord,
  range: { min: number; max: number },
): GuitarPosition[] {
  const tones = pitchClasses(chord);
  let best: GuitarPosition[] = [],
    bestScore = Infinity;
  for (let first = 0; first < 4; first++) {
    const choices = [first, first + 1, first + 2].map((string) =>
      Array.from({ length: range.max - range.min + 1 }, (_, offset) => {
        const fret = range.min + offset;
        return { string, fret, midi: guitarTuning[string] + fret };
      }).filter((p) => tones.includes(mod(p.midi))),
    );
    for (const a of choices[0])
      for (const b of choices[1])
        for (const c of choices[2]) {
          const positions = [a, b, c];
          if (new Set(positions.map((p) => mod(p.midi))).size !== 3) continue;
          const fretted = positions
            .filter((p) => p.fret > 0)
            .map((p) => p.fret);
          const span = fretted.length
            ? Math.max(...fretted) - Math.min(...fretted)
            : 0;
          if (span > 3) continue;
          const score =
            first * 100 + span * 5 + positions.reduce((n, p) => n + p.fret, 0);
          if (score < bestScore) {
            best = positions;
            bestScore = score;
          }
        }
  }
  return best;
}

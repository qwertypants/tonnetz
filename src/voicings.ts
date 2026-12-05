import {
  chordNoteName,
  guitarTuning,
  midiNotes,
  mod,
  pitchClasses,
  type Chord,
} from "./music";

type FocusStop =
  | { kind: "all"; label: string }
  | {
      kind: "position";
      label: string;
      octave: number;
      range: { min: number; max: number };
    };
export const focusStops: FocusStop[] = [
  { kind: "all", label: "All" },
  { kind: "position", label: "Low", octave: 3, range: { min: 0, max: 4 } },
  { kind: "position", label: "Middle", octave: 4, range: { min: 3, max: 7 } },
  { kind: "position", label: "High", octave: 5, range: { min: 8, max: 12 } },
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

export type PlaybackInstrument = "piano" | "guitar";

export function playbackNotes(
  chord: Chord,
  focus: FocusStop,
  instrument: PlaybackInstrument,
) {
  if (instrument === "piano")
    return pianoVoicing(chord, focus.kind === "position" ? focus.octave : 3);
  return guitarVoicing(
    chord,
    focus.kind === "position" ? focus.range : { min: 0, max: 4 },
  ).map((note) => note.midi);
}

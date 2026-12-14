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
  const stringGroups = tones.length === 3
    ? [[0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5]]
    : Array.from({ length: 64 }, (_, mask) =>
        guitarTuning.flatMap((_, string) => mask & (1 << string) ? [string] : []),
      ).filter((strings) => strings.length === 4);
  let best: GuitarPosition[] = [],
    bestScore = Infinity;
  for (const strings of stringGroups) {
    const choices = strings.map((string) =>
      Array.from({ length: range.max - range.min + 1 }, (_, offset) => {
        const fret = range.min + offset;
        return { string, fret, midi: guitarTuning[string] + fret };
      }).filter((p) => tones.includes(mod(p.midi))),
    );
    const search = (positions: GuitarPosition[], pitches: number[]) => {
      if (positions.length < choices.length) {
        for (const position of choices[positions.length]) {
          const pitch = mod(position.midi);
          if (!pitches.includes(pitch)) search([...positions, position], [...pitches, pitch]);
        }
        return;
      }
      const fretted = positions.filter((p) => p.fret > 0).map((p) => p.fret);
      const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
      if (span > 3) return;
      const score = strings[0] * 100 + span * 5 + positions.reduce((sum, p) => sum + p.fret, 0);
      if (score < bestScore) {
        best = positions;
        bestScore = score;
      }
    };
    search([], []);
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

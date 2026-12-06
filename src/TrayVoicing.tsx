import { chordRole, type Chord } from "./music";
import { focusStops, guitarVoicing, pianoVoicing, type PlaybackInstrument } from "./voicings";

export function TrayVoicing({ chord, position, instrument }: {
  chord: Chord;
  position: number;
  instrument: PlaybackInstrument;
}) {
  const focus = focusStops[position];
  if (instrument === "guitar") {
    const range = focus.kind === "position" ? focus.range : { min: 0, max: 4 };
    const notes = guitarVoicing(chord, range);
    const firstFret = range.min;
    const fretCount = range.max - range.min + 1;
    return (
      <svg className="tray-voicing tray-guitar" viewBox="0 0 112 57" aria-hidden="true">
        {Array.from({ length: 6 }, (_, string) => (
          <line key={string} x1="9" x2="103" y1={5 + string * 7.5} y2={5 + string * 7.5} />
        ))}
        {Array.from({ length: fretCount + 1 }, (_, fret) => (
          <line key={fret} x1={9 + fret * 94 / fretCount} x2={9 + fret * 94 / fretCount} y1="5" y2="42.5" />
        ))}
        {notes.map(({ string, fret, midi }) => (
          <circle key={string} data-string={string + 1} data-fret={fret} data-note-midi={midi} data-tone={chordRole(chord, midi)}
            cx={fret === firstFret && fret === 0 ? 9 : 9 + (fret - firstFret + 0.5) * 94 / fretCount}
            cy={5 + string * 7.5} r="3.5" />
        ))}
        <text x="9" y="53">{firstFret === 0 ? "OPEN" : `${firstFret}fr`}</text>
      </svg>
    );
  }

  const octave = focus.kind === "position" ? focus.octave : 3;
  const notes = pianoVoicing(chord, octave);
  const start = (octave + 1) * 12;
  const lastNote = Math.max(start + 11, ...notes);
  const isWhiteKey = (midi: number) => [0, 2, 4, 5, 7, 9, 11].includes(midi % 12);
  const end = isWhiteKey(lastNote) ? lastNote : lastNote + 1;
  const white = Array.from({ length: end - start + 1 }, (_, index) => start + index)
    .filter(isWhiteKey);
  const black = Array.from({ length: end - start + 1 }, (_, index) => start + index)
    .filter((midi) => !isWhiteKey(midi));
  return (
    <svg className="tray-voicing tray-piano" viewBox={`0 0 ${white.length * 12} 42`} aria-hidden="true">
      {white.map((midi, index) => (
        <rect key={midi} className={notes.includes(midi) ? "marked" : ""}
          data-note-midi={notes.includes(midi) ? midi : undefined}
          data-tone={notes.includes(midi) ? chordRole(chord, midi) : undefined}
          x={index * 12 + 0.5} y="1" width="11" height="39" rx="1" />
      ))}
      {black.map((midi) => (
        <rect key={midi} className={`black-key ${notes.includes(midi) ? "marked" : ""}`}
          data-note-midi={notes.includes(midi) ? midi : undefined}
          data-tone={notes.includes(midi) ? chordRole(chord, midi) : undefined}
          x={white.filter((key) => key < midi).length * 12 - 3.5} y="1" width="7" height="24" rx="1" />
      ))}
      <rect className="octave-badge" x="1" y="28" width="17" height="12" rx="1" />
      <text className="octave-label" x="3" y="37">C{octave}</text>
    </svg>
  );
}

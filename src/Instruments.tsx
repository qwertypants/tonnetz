import {
  chordName,
  chordNoteName,
  chordTone,
  guitarTuning,
  noteName,
  pitchClasses,
  type Chord,
} from "./music";
import {
  focusStops,
  guitarVoicing,
  noteWithOctave,
  pianoVoicing,
} from "./voicings";

const pianoRangeLabel = (octave: number | null) =>
  octave === null ? "C3–B6" : `C${octave}–G${octave + 1}`;

function Piano({ chord, octave }: { chord: Chord; octave: number | null }) {
  const base = octave === null ? 48 : (octave + 1) * 12;
  const voicing = octave === null ? null : pianoVoicing(chord, octave);
  const highlighted = (pitch: number) =>
    voicing ? voicing.includes(base + pitch) : chordTone(chord, pitch);
  // End at G so the highest possible fifth, F♯, has a full white key on either side.
  const keys = Array.from(
    { length: octave === null ? 48 : 20 },
    (_, pitch) => pitch,
  );
  const white = keys.filter((pitch) =>
    [0, 2, 4, 5, 7, 9, 11].includes(pitch % 12),
  );
  const black = keys.filter((pitch) => !white.includes(pitch));
  const description = voicing
    ? voicing.map((midi) => noteWithOctave(chord, midi))
    : pitchClasses(chord).map((pitch) => chordNoteName(chord, pitch));
  return (
    <svg
      className="piano"
      viewBox={`0 0 ${white.length * 40} 200`}
      role="img"
      aria-label={`${chordName(chord)} notes on piano, keys ${pianoRangeLabel(octave)}: ${description.join(", ")}`}
    >
      {white.map((p, i) => (
        <g key={p}>
          <rect
            data-midi={base + p}
            className={`white-key ${highlighted(p) ? "lit" : ""}`}
            x={i * 40 + 1}
            y="1"
            width="38"
            height="194"
            rx="5"
          />
          {highlighted(p) && (
            <>
              <circle cx={i * 40 + 20} cy="154" r="4" />
              <text x={i * 40 + 20} y="184">
                {p % 12 === 0
                  ? noteWithOctave(chord, base + p)
                  : chordNoteName(chord, p)}
              </text>
            </>
          )}
        </g>
      ))}
      {black.map((p) => {
        const x = white.filter((w) => w < p).length * 40;
        return (
          <g key={p}>
            <rect
              data-midi={base + p}
              className={`black-key ${highlighted(p) ? "lit" : ""}`}
              x={x - 12}
              y="0"
              width="24"
              height="114"
              rx="4"
            />
            {highlighted(p) && (
              <>
                <circle cx={x} cy="70" r="4" />
                <text
                  className="black-label"
                  x={x}
                  y="97"
                  textLength="20"
                  lengthAdjust="spacingAndGlyphs"
                >
                  {chordNoteName(chord, p)}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
function Guitar({
  chord,
  range,
}: {
  chord: Chord;
  range: { min: number; max: number } | null;
}) {
  const voicing = range ? guitarVoicing(chord, range) : null;
  const { min, max } = range ?? { min: 0, max: 12 };
  const frets = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const fretCenter = (fret: number) =>
    (min === 0 ? 47 : 67) + (fret - min) * 41;
  const boardStart = range && min === 0 ? 68 : 46;
  const boardEnd = fretCenter(max) + 29;
  const highlighted = (string: number, fret: number) =>
    voicing
      ? voicing.some((p) => p.string === string && p.fret === fret)
      : chordTone(chord, guitarTuning[string] + fret);
  const description = voicing
    ? `, play ${voicing.map((p) => `string ${p.string + 1} fret ${p.fret}`).join(", ")}, skip other strings`
    : "";
  return (
    <svg
      className="guitar"
      viewBox={`0 0 ${boardEnd + 12} 170`}
      role="img"
      aria-label={`${chordName(chord)} chord tones on a standard-tuning guitar fretboard, frets ${min} through ${max}${description}`}
    >
      <rect
        x={boardStart}
        y="20"
        width={boardEnd - boardStart}
        height="120"
        rx="3"
        fill="#20272a"
      />
      {frets.map((fret) => (
        <g key={fret}>
          <line
            x1={fretCenter(fret) + 21}
            x2={fretCenter(fret) + 21}
            y1="20"
            y2="140"
            className={fret === 0 ? "nut" : "fret"}
          />
          <text className="fret-number" x={fretCenter(fret)} y="161">
            {fret}
          </text>
        </g>
      ))}
      {frets
        .filter((fret) => [3, 5, 7, 9, 12].includes(fret))
        .map((fret) => (
          <circle key={fret} className="fret-marker" cx={fretCenter(fret)} cy="80" r="3" />
        ))}
      {guitarTuning.map((midi, string) => (
        <g key={midi}>
          <text x="15" y={35 + string * 21}>
            {noteName(midi)}
          </text>
          {voicing && (
            <text className="string-status" x="31" y={34 + string * 21}>
              {voicing.some((p) => p.string === string) ? string + 1 : "×"}
            </text>
          )}
          <line
            className="string"
            x1={boardStart - 2}
            x2={boardEnd}
            y1={30 + string * 21}
            y2={30 + string * 21}
            strokeWidth={0.7 + string * 0.22}
          />
          {frets.map((fret) => {
            if (!highlighted(string, fret)) return null;
            const name = chordNoteName(chord, midi + fret);
            return (
              <g
                key={fret}
                data-string={string + 1}
                data-fret={fret}
                className={voicing ? "voicing-note" : ""}
              >
                <circle
                  className={
                    (midi + fret) % 12 === chord.root
                      ? "root-note"
                      : "chord-note"
                  }
                  cx={fretCenter(fret)}
                  cy={30 + string * 21}
                  r="9"
                />
                <text
                  className="fret-note"
                  x={fretCenter(fret)}
                  y={34 + string * 21}
                  textLength={name.length > 1 ? 14 : undefined}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {name}
                </text>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function Instruments({
  chord,
  position,
}: {
  chord: Chord;
  position: number;
}) {
  const focus = focusStops[position];
  const octave = focus.kind === "position" ? focus.octave : null;
  const range = focus.kind === "position" ? focus.range : null;
  const notes = octave === null ? null : pianoVoicing(chord, octave);
  return (
    <>
      <p className="compact-focus-detail" aria-live="polite">
        {focus.kind === "all"
          ? "All chord positions"
          : `${focus.label} · octave ${focus.octave} · frets ${focus.range.min}–${focus.range.max}`}
      </p>
      <div className={`instrument-grid${focus.kind === "all" ? " stacked" : ""}`}>
        <div className="instrument">
          <Piano chord={chord} octave={octave} />
          {notes && (
            <p className="focus-caption">
              Play{" "}
              {notes.map((midi) => noteWithOctave(chord, midi)).join(" · ")}
            </p>
          )}
        </div>
        <div className="instrument">
          <Guitar chord={chord} range={range} />
          {range && (
            <p className="focus-caption">
              × skip{range.min === 0 && " · 0 open"}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

import { useState } from "react";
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
  guitarOptions,
  guitarVoicing,
  noteWithOctave,
  pianoOptions,
  pianoVoicing,
} from "./voicings";

function Piano({ chord, octave }: { chord: Chord; octave: number | null }) {
  const base = ((octave ?? 3) + 1) * 12;
  const voicing = octave === null ? null : pianoVoicing(chord, octave);
  const highlighted = (pitch: number) =>
    voicing ? voicing.includes(base + pitch) : chordTone(chord, pitch);
  const white = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23];
  const black = [1, 3, 6, 8, 10, 13, 15, 18, 20, 22];
  return (
    <svg
      className="piano"
      viewBox="0 0 560 138"
      role="img"
      aria-label={`${chordName(chord)} notes on piano${octave === null ? "" : `, octave ${octave}`}: ${pitchClasses(
        chord,
      )
        .map((p) => chordNoteName(chord, p))
        .join(", ")}`}
    >
      {white.map((p, i) => (
        <g key={p}>
          <rect
            data-midi={base + p}
            className={`white-key ${highlighted(p) ? "lit" : ""}`}
            x={i * 40 + 1}
            y="1"
            width="38"
            height="132"
            rx="5"
          />
          {highlighted(p) && (
            <>
              <circle cx={i * 40 + 20} cy="100" r="3" />
              <text x={i * 40 + 20} y="122">
                {chordNoteName(chord, p)}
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
              height="79"
              rx="4"
            />
            {highlighted(p) && (
              <text className="black-label" x={x} y="65">
                {chordNoteName(chord, p)}
              </text>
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
      viewBox="0 0 580 170"
      role="img"
      aria-label={`${chordName(chord)} chord tones on a standard-tuning guitar fretboard, frets zero through twelve${description}`}
    >
      <rect x="46" y="20" width="522" height="120" rx="3" fill="#20272a" />
      {range && (
        <rect
          className="focus-zone"
          x={27 + range.min * 41}
          y="17"
          width={(range.max - range.min + 1) * 41}
          height="125"
          rx="5"
        />
      )}
      {Array.from({ length: 13 }, (_, fret) => (
        <g key={fret}>
          <line
            x1={68 + fret * 41}
            x2={68 + fret * 41}
            y1="20"
            y2="140"
            className={fret === 0 ? "nut" : "fret"}
          />
          <text x={fret === 0 ? 47 : 47 + fret * 41} y="161">
            {fret}
          </text>
        </g>
      ))}
      {[3, 5, 7, 9, 12].map((f) => (
        <circle key={f} cx={47 + f * 41} cy="80" r="3" fill="#596061" />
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
            x1="44"
            x2="568"
            y1={30 + string * 21}
            y2={30 + string * 21}
            strokeWidth={0.7 + string * 0.22}
          />
          {Array.from(
            { length: 13 },
            (_, fret) =>
              highlighted(string, fret) && (
                <g key={fret} data-string={string + 1} data-fret={fret}>
                  <circle
                    className={
                      (midi + fret) % 12 === chord.root
                        ? "root-note"
                        : "chord-note"
                    }
                    cx={47 + fret * 41}
                    cy={30 + string * 21}
                    r="9"
                  />
                  <text
                    className="fret-note"
                    x={47 + fret * 41}
                    y={34 + string * 21}
                  >
                    {chordNoteName(chord, midi + fret)}
                  </text>
                </g>
              ),
          )}
        </g>
      ))}
    </svg>
  );
}

export function Instruments({ chord }: { chord: Chord }) {
  const [pianoFocus, setPianoFocus] = useState(pianoOptions[0]);
  const [guitarFocus, setGuitarFocus] = useState(guitarOptions[0]);
  const pianoNotes =
    pianoFocus.octave === null ? null : pianoVoicing(chord, pianoFocus.octave);
  const guitarNotes = guitarFocus.range
    ? guitarVoicing(chord, guitarFocus.range)
    : null;
  return (
    <div className="instrument-grid">
      <div className="instrument">
        <div className="instrument-label">
          <span>PIANO</span>
          <span>CHORD TONES</span>
        </div>
        <label className="focus-control">
          Focus
          <select
            aria-label="Piano focus"
            value={pianoFocus.value}
            onChange={(event) => {
              const option = pianoOptions.find(
                (o) => o.value === event.target.value,
              );
              if (option) setPianoFocus(option);
            }}
          >
            {pianoOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Piano chord={chord} octave={pianoFocus.octave} />
        {pianoNotes && (
          <p className="focus-caption" aria-live="polite">
            Play{" "}
            {pianoNotes.map((midi) => noteWithOctave(chord, midi)).join(" · ")}
          </p>
        )}
      </div>
      <div className="instrument">
        <div className="instrument-label">
          <span>GUITAR</span>
          <span>STANDARD · E A D G B E</span>
        </div>
        <label className="focus-control">
          Focus
          <select
            aria-label="Guitar focus"
            value={guitarFocus.value}
            onChange={(event) => {
              const option = guitarOptions.find(
                (o) => o.value === event.target.value,
              );
              if (option) setGuitarFocus(option);
            }}
          >
            {guitarOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Guitar chord={chord} range={guitarFocus.range} />
        {guitarNotes && (
          <p className="focus-caption" aria-live="polite">
            {guitarNotes.length
              ? "Play marked strings only · × skip · 0 open"
              : "No compact triad in this range. Try a neighboring range."}
          </p>
        )}
      </div>
    </div>
  );
}

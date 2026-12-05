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

function Piano({ chord, octave }: { chord: Chord; octave: number | null }) {
  const base = 48;
  const voicing = octave === null ? null : pianoVoicing(chord, octave);
  const highlighted = (pitch: number) =>
    voicing ? voicing.includes(base + pitch) : chordTone(chord, pitch);
  const white = Array.from({ length: 4 }, (_, octave) =>
    [0, 2, 4, 5, 7, 9, 11].map((p) => p + octave * 12),
  ).flat();
  const black = Array.from({ length: 4 }, (_, octave) =>
    [1, 3, 6, 8, 10].map((p) => p + octave * 12),
  ).flat();
  return (
    <svg
      className="piano"
      viewBox="0 0 1120 200"
      role="img"
      aria-label={`${chordName(chord)} notes on piano${octave === null ? "" : `, octave ${octave}`}: ${pitchClasses(
        chord,
      )
        .map((p) => chordNoteName(chord, p))
        .join(", ")}`}
    >
      {white.map((p, i) => (
        <g
          key={p}
          className={voicing && !highlighted(p) ? "piano-context" : ""}
        >
          <rect
            data-midi={base + p}
            className={`white-key ${highlighted(p) ? "lit" : chordTone(chord, p) ? "context-key" : ""}`}
            x={i * 40 + 1}
            y="1"
            width="38"
            height="194"
            rx="5"
          />
          {chordTone(chord, p) && (
            <>
              <circle cx={i * 40 + 20} cy="154" r="3" />
              <text x={i * 40 + 20} y="184">
                {p % 12 === 0
                  ? `C${Math.floor((base + p) / 12) - 1}`
                  : chordNoteName(chord, p)}
              </text>
            </>
          )}
        </g>
      ))}
      {black.map((p) => {
        const x = white.filter((w) => w < p).length * 40;
        return (
          <g
            key={p}
            className={voicing && !highlighted(p) ? "piano-context" : ""}
          >
            <rect
              data-midi={base + p}
              className={`black-key ${highlighted(p) ? "lit" : chordTone(chord, p) ? "context-key" : ""}`}
              x={x - 12}
              y="0"
              width="24"
              height="114"
              rx="4"
            />
            {chordTone(chord, p) && (
              <text className="black-label" x={x} y="97">
                {p % 12 === 0
                  ? `C${Math.floor((base + p) / 12) - 1}`
                  : chordNoteName(chord, p)}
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
              chordTone(chord, midi + fret) && (
                <g
                  key={fret}
                  data-string={string + 1}
                  data-fret={fret}
                  className={
                    voicing
                      ? highlighted(string, fret)
                        ? "voicing-note"
                        : "context-note"
                      : ""
                  }
                >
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

export function Instruments({
  chord,
  position,
  onPositionChange,
}: {
  chord: Chord;
  position: number;
  onPositionChange: (position: number) => void;
}) {
  const focus = focusStops[position];
  const octave = focus.kind === "position" ? focus.octave : null;
  const range = focus.kind === "position" ? focus.range : null;
  const notes = octave === null ? null : pianoVoicing(chord, octave);
  const detail =
    focus.kind === "all"
      ? "Every chord position, in view"
      : `Piano octave ${focus.octave} · Guitar frets ${focus.range.min}–${focus.range.max}`;
  return (
    <>
      <p className="compact-focus-detail" aria-live="polite">
        {focus.kind === "all"
          ? "All chord positions"
          : `${focus.label} · octave ${focus.octave} · frets ${focus.range.min}–${focus.range.max}`}
      </p>
      <div className="focus-slider-panel">
        <div className="focus-slider-heading">
          <label htmlFor="instrument-focus">Find your position</label>
          <span>
            {focus.label === "All"
              ? "ALL POSITIONS"
              : `${focus.label.toUpperCase()} FOCUS`}
          </span>
        </div>
        <input
          id="instrument-focus"
          className="focus-slider"
          type="range"
          min="0"
          max={focusStops.length - 1}
          step="1"
          value={position}
          aria-label="Instrument focus"
          aria-valuetext={`${focus.label}. ${detail}`}
          onChange={(event) =>
            onPositionChange(event.currentTarget.valueAsNumber)
          }
          style={{
            background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${(position / (focusStops.length - 1)) * 100}%, #475242 ${(position / (focusStops.length - 1)) * 100}%, #475242 100%) center / 100% 4px no-repeat`,
          }}
        />
        <div className="focus-stops" aria-hidden="true">
          {focusStops.map((stop, index) => (
            <span
              key={stop.label}
              className={index === position ? "active" : ""}
            >
              {stop.label}
            </span>
          ))}
        </div>
        <p className="focus-detail" aria-live="polite">
          {detail}
        </p>
      </div>
      <div className="instrument-grid">
        <div className="instrument">
          <div className="instrument-label">
            <span>PIANO</span>
            <span className="instrument-range">C3–B6</span>
          </div>
          <Piano chord={chord} octave={octave} />
          {notes && (
            <p className="focus-caption piano-caption">
              Play{" "}
              {notes.map((midi) => noteWithOctave(chord, midi)).join(" · ")}
            </p>
          )}
        </div>
        <div className="instrument">
          <div className="instrument-label">
            <span>GUITAR</span>
            <span className="instrument-tuning">STANDARD · E A D G B E</span>
            {range && (
              <span className="compact-guitar-caption">
                Bright notes · × skip · 0 open
              </span>
            )}
          </div>
          <Guitar chord={chord} range={range} />
          {range && (
            <p className="focus-caption guitar-caption">
              Bright notes form the focused chord · × skip · 0 open
            </p>
          )}
        </div>
      </div>
    </>
  );
}

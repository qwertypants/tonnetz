import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import {
  chordName,
  chordNoteName,
  chordRole,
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

type PlayHandlers = {
  onPlayNote: (midi: number) => void;
  onPlayChord: () => void;
};

function playFromClick(
  event: MouseEvent<SVGSVGElement>,
  handlers: PlayHandlers,
  touchPoint: { x: number; y: number } | null,
) {
  if (event.detail > 0) {
    const { x, y } = touchPoint ?? { x: event.clientX, y: event.clientY };
    const bounds = event.currentTarget.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom)
      return;
  }
  const note =
    event.target instanceof Element
      ? event.target.closest<SVGGElement>("[data-note-midi]")
      : null;
  if (note) handlers.onPlayNote(Number(note.dataset.noteMidi));
  else handlers.onPlayChord();
}

function playFromKeyboard(event: KeyboardEvent<SVGSVGElement>, handlers: PlayHandlers) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const target = event.target;
  if (target !== event.currentTarget && !(target instanceof Element && target.matches("[data-note-midi]"))) return;
  event.preventDefault();
  if (target instanceof Element && target.matches("[data-note-midi]"))
    handlers.onPlayNote(Number((target as SVGGElement).dataset.noteMidi));
  else handlers.onPlayChord();
}

function useDiagramInteraction(handlers: PlayHandlers) {
  const touchPoint = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      touchPoint.current = event.pointerType === "touch"
        ? { x: event.clientX, y: event.clientY }
        : null;
    },
    onPointerCancel: () => { touchPoint.current = null; },
    onClick: (event: MouseEvent<SVGSVGElement>) => {
      playFromClick(event, handlers, touchPoint.current);
      touchPoint.current = null;
    },
    onKeyDown: (event: KeyboardEvent<SVGSVGElement>) => playFromKeyboard(event, handlers),
  };
}

function Piano({ chord, octave, ...handlers }: { chord: Chord; octave: number | null } & PlayHandlers) {
  const interaction = useDiagramInteraction(handlers);
  const base = octave === null ? 48 : (octave + 1) * 12;
  const voicing = octave === null ? null : pianoVoicing(chord, octave);
  const toneAt = (pitch: number) =>
    !voicing || voicing.includes(base + pitch) ? chordRole(chord, pitch) : undefined;
  // Include a white key beyond the highest possible tone.
  const keys = Array.from(
    { length: octave === null ? 48 : pitchClasses(chord).length === 4 ? 24 : 20 },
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
      role="group"
      tabIndex={0}
      aria-label={`${chordName(chord)} notes on piano, keys ${pianoRangeLabel(octave)}: ${description.join(", ")}`}
      aria-description="Press Enter or Space to play the chord. Tab to a highlighted note to play it alone."
      {...interaction}
    >
      {white.map((p, i) => {
        const tone = toneAt(p);
        return (
          <g
            key={p}
            data-tone={tone}
            data-note-midi={tone ? base + p : undefined}
            role={tone ? "button" : undefined}
            tabIndex={tone ? 0 : undefined}
            aria-label={tone ? `Play ${noteWithOctave(chord, base + p)} on piano` : undefined}
            aria-description={tone}
          >
            <rect
              data-midi={base + p}
              className={`white-key ${tone ? "lit" : ""}`}
              x={i * 40 + 1}
              y="1"
              width="38"
              height="194"
              rx="5"
            />
            {tone && (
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
        );
      })}
      {black.map((p) => {
        const x = white.filter((w) => w < p).length * 40;
        const tone = toneAt(p);
        return (
          <g
            key={p}
            data-tone={tone}
            data-note-midi={tone ? base + p : undefined}
            role={tone ? "button" : undefined}
            tabIndex={tone ? 0 : undefined}
            aria-label={tone ? `Play ${noteWithOctave(chord, base + p)} on piano` : undefined}
            aria-description={tone}
          >
            <rect
              data-midi={base + p}
              className={`black-key ${tone ? "lit" : ""}`}
              x={x - 12}
              y="0"
              width="24"
              height="114"
              rx="4"
            />
            {tone && (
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
  ...handlers
}: {
  chord: Chord;
  range: { min: number; max: number } | null;
} & PlayHandlers) {
  const interaction = useDiagramInteraction(handlers);
  const voicing = range ? guitarVoicing(chord, range) : null;
  const { min, max } = range ?? { min: 0, max: 12 };
  const frets = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const fretCenter = (fret: number) =>
    (min === 0 ? 47 : 67) + (fret - min) * 41;
  const boardStart = range && min === 0 ? 68 : 46;
  const boardEnd = fretCenter(max) + 29;
  const description = voicing
    ? `, ${voicing.map((p) => `string ${p.string + 1} fret ${p.fret}`).join(", ")}`
    : "";
  return (
    <svg
      className="guitar"
      viewBox={`0 0 ${boardEnd + 12} 170`}
      role="group"
      tabIndex={0}
      aria-label={`${chordName(chord)} chord tones on a standard-tuning guitar fretboard, frets ${min} through ${max}${description}`}
      aria-description="Press Enter or Space to play the chord. Tab to a highlighted note to play it alone."
      {...interaction}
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
            const tone = chordRole(chord, midi + fret);
            if (!tone || (voicing && !voicing.some((p) => p.string === string && p.fret === fret))) return null;
            const name = chordNoteName(chord, midi + fret);
            return (
              <g
                key={fret}
                data-string={string + 1}
                data-fret={fret}
                data-note-midi={midi + fret}
                data-tone={tone}
                role="button"
                tabIndex={0}
                aria-label={`Play ${noteWithOctave(chord, midi + fret)} on guitar string ${string + 1}, fret ${fret}`}
                aria-description={tone}
                className={voicing ? "voicing-note" : ""}
              >
                <circle
                  className={
                    tone === "root"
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
  onPlayNote,
  onPlayChord,
}: {
  chord: Chord;
  position: number;
  onPlayNote: (midi: number) => void;
  onPlayChord: (instrument: "piano" | "guitar") => void;
}) {
  const focus = focusStops[position];
  const octave = focus.kind === "position" ? focus.octave : null;
  const range = focus.kind === "position" ? focus.range : null;
  const notes = octave === null ? null : pianoVoicing(chord, octave);
  return (
    <>
      <div className={`instrument-grid${focus.kind === "all" ? " stacked" : ""}`}>
        <div className="instrument">
          <Piano chord={chord} octave={octave} onPlayNote={onPlayNote} onPlayChord={() => onPlayChord("piano")} />
          {notes && (
            <p className="focus-caption">
              {notes.map((midi) => noteWithOctave(chord, midi)).join(" · ")}
            </p>
          )}
        </div>
        <div className="instrument">
          <Guitar chord={chord} range={range} onPlayNote={onPlayNote} onPlayChord={() => onPlayChord("guitar")} />
        </div>
      </div>
    </>
  );
}

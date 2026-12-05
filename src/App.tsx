import { useEffect, useRef, useState, type PointerEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Plus, X, Volume2, ArrowDown, AudioLines, Trash2 } from "lucide-react";
import {
  chordId,
  chordName,
  chordNoteName,
  rootName,
  chordTone,
  guitarTuning,
  noteName,
  pitchClasses,
  points,
  tiles,
  type Chord,
} from "./music";
import { closeAudio, playChord } from "./audio";
gsap.registerPlugin(useGSAP);
type Saved = { id: number; chord: Chord };
type Drag = { chord: Chord; x: number; y: number; over: boolean };
const initial: Chord = { root: 0, quality: "major" };
function Piano({ chord }: { chord: Chord }) {
  const white = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23];
  const black = [1, 3, 6, 8, 10, 13, 15, 18, 20, 22];
  return (
    <svg
      className="piano"
      viewBox="0 0 560 138"
      role="img"
      aria-label={`${chordName(chord)} notes on piano: ${pitchClasses(chord)
        .map((p) => chordNoteName(chord, p))
        .join(", ")}`}
    >
      {white.map((p, i) => (
        <g key={p}>
          <rect
            className={`white-key ${chordTone(chord, p) ? "lit" : ""}`}
            x={i * 40 + 1}
            y="1"
            width="38"
            height="132"
            rx="5"
          />
          {chordTone(chord, p) && (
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
              className={`black-key ${chordTone(chord, p) ? "lit" : ""}`}
              x={x - 12}
              y="0"
              width="24"
              height="79"
              rx="4"
            />
            {chordTone(chord, p) && (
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
function Guitar({ chord }: { chord: Chord }) {
  return (
    <svg
      className="guitar"
      viewBox="0 0 580 170"
      role="img"
      aria-label={`${chordName(chord)} chord tones on a standard-tuning guitar fretboard, frets zero through twelve`}
    >
      <rect x="46" y="20" width="522" height="120" rx="3" fill="#20272a" />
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
                <g key={fret}>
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
export default function App() {
  const root = useRef<HTMLDivElement>(null),
    trayRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<Chord>(initial),
    [tray, setTray] = useState<Saved[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null),
    [error, setError] = useState(""),
    [announcement, setAnnouncement] = useState("");
  const nextId = useRef(0),
    gesture = useRef<{
      chord: Chord;
      startX: number;
      startY: number;
      moved: boolean;
    } | null>(null);
  const suppressClick = useRef(false);
  const { contextSafe } = useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".enter", {
          autoAlpha: 0,
          y: 14,
          duration: 0.7,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "all",
        });
        gsap.from(".tile", {
          opacity: 0,
          duration: 0.8,
          stagger: { each: 0.018, from: "center" },
          clearProps: "opacity",
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );
  useEffect(() => () => closeAudio(), []);
  const motion = () =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const play = contextSafe((chord: Chord) => {
    setSelected(chord);
    setError("");
    void playChord(chord).catch(() =>
      setError("Sound could not start. Tap a chord to try again."),
    );
    if (motion())
      gsap.fromTo(
        ".selected-name",
        { opacity: 0.4, y: 3 },
        { opacity: 1, y: 0, duration: 0.3, overwrite: "auto" },
      );
  });
  const add = contextSafe((chord: Chord) => {
    const id = nextId.current++;
    setTray((items) => [...items, { id, chord }]);
    setAnnouncement(`${chordName(chord)} added to tray`);
    if (motion())
      gsap.fromTo(
        trayRef.current,
        { borderColor: "#c4df9b" },
        { borderColor: "#353e42", duration: 0.7, overwrite: "auto" },
      );
  });
  useGSAP(
    () => {
      if (tray.length && motion())
        gsap.from(".tray-item:last-child", {
          opacity: 0,
          y: 12,
          scale: 0.9,
          duration: 0.35,
          ease: "back.out(1.5)",
          clearProps: "all",
        });
    },
    { scope: root, dependencies: [tray.at(-1)?.id] },
  );
  const remove = contextSafe((id: number, element: HTMLElement) => {
    const done = () =>
      setTray((items) => items.filter((item) => item.id !== id));
    if (motion())
      gsap.to(element, {
        opacity: 0,
        scale: 0.85,
        duration: 0.16,
        onComplete: done,
        overwrite: "auto",
      });
    else done();
  });
  function pointerDown(event: PointerEvent<SVGGElement>, chord: Chord) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      chord,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    suppressClick.current = false;
  }
  function pointerMove(event: PointerEvent<SVGGElement>) {
    const g = gesture.current;
    if (!g) return;
    if (Math.hypot(event.clientX - g.startX, event.clientY - g.startY) > 8)
      g.moved = true;
    if (!g.moved) return;
    const rect = trayRef.current?.getBoundingClientRect();
    const over =
      !!rect &&
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    setDrag({ chord: g.chord, x: event.clientX, y: event.clientY, over });
  }
  function pointerUp(event: PointerEvent<SVGGElement>) {
    const g = gesture.current;
    if (g?.moved) {
      const rect = trayRef.current?.getBoundingClientRect();
      if (
        rect &&
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      )
        add(g.chord);
      suppressClick.current = true;
    }
    gesture.current = null;
    setDrag(null);
  }
  return (
    <div ref={root} className={`app ${selected.quality}`}>
      <header className="enter">
        <a className="brand" href="./" aria-label="Tonnetz home">
          <span className="brand-mark">△</span> tonnetz
          <span className="brand-dot">.</span>
        </a>
        <span className="header-note">A LITTLE SPACE FOR HARMONY</span>
        <Volume2 size={18} aria-label="Sound enabled" />
      </header>
      <main>
        <div className="intro enter">
          <span className="eyebrow">
            <span /> CONNECTED BY SOUND
          </span>
          <h1>
            Follow your ear<span>.</span>
          </h1>
          <p>Tap a triangle. Find a feeling. Keep what resonates.</p>
        </div>
        <section className="explorer enter" aria-label="Tonnetz chord explorer">
          <div className="section-top">
            <span className="section-label">01 / EXPLORE</span>
            <div className="legend">
              <span className="major-dot" /> major{" "}
              <span className="minor-dot" /> minor
            </div>
          </div>
          <svg
            className="tonnetz"
            viewBox="0 0 665 346"
            aria-label="Tonnetz, tap a triangle to hear its chord"
          >
            <defs>
              <radialGradient id="glow">
                <stop stopColor="#c4df9b" stopOpacity=".12" />
                <stop offset="1" stopColor="#c4df9b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="330" cy="170" rx="330" ry="190" fill="url(#glow)" />
            {tiles.map((tile) => (
              <g
                key={chordId(tile.chord)}
                className={`tile ${tile.chord.quality} ${chordId(selected) === chordId(tile.chord) ? "selected" : ""}`}
                role="button"
                tabIndex={0}
                aria-label={`${rootName(tile.chord)} ${tile.chord.quality}`}
                aria-pressed={chordId(selected) === chordId(tile.chord)}
                onPointerDown={(e) => pointerDown(e, tile.chord)}
                onPointerMove={pointerMove}
                onPointerUp={pointerUp}
                onPointerCancel={() => {
                  gesture.current = null;
                  setDrag(null);
                  suppressClick.current = true;
                }}
                onClick={() => {
                  if (!suppressClick.current) play(tile.chord);
                  suppressClick.current = false;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    play(tile.chord);
                  }
                }}
              >
                <polygon
                  points={tile.vertices.map((p) => `${p.x},${p.y}`).join(" ")}
                />
                <text x={tile.x} y={tile.y + 6}>
                  {chordName(tile.chord)}
                </text>
              </g>
            ))}
            <g className="lattice-notes" aria-hidden="true">
              {points.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r="10" />
                  <text x={p.x} y={p.y + 3}>
                    {noteName(p.pitch)}
                  </text>
                </g>
              ))}
            </g>
          </svg>
          <div className="layout-caption">
            <span>
              Every triangle is a chord. Every neighbor shares a note.
            </span>
            <span className="drag-hint">
              DRAG TO COLLECT <ArrowDown size={12} />
            </span>
          </div>
        </section>
        <section
          className="instruments enter"
          aria-label="Selected chord on instruments"
        >
          <div className="chord-heading">
            <div className="selected-name">
              <h2>{chordName(selected)}</h2>
              <span>{selected.quality} triad</span>
            </div>
            <div className="tone-list">
              {pitchClasses(selected).map((p, i) => (
                <span key={p}>
                  <b>{chordNoteName(selected, p)}</b>
                  <small>{["root", "third", "fifth"][i]}</small>
                </span>
              ))}
            </div>
            <button
              className="add-button"
              onClick={() => add(selected)}
              aria-label={`Add ${chordName(selected)} to tray`}
            >
              <Plus size={17} />
              <span>Keep chord</span>
            </button>
          </div>
          <div className="instrument-grid">
            <div className="instrument">
              <div className="instrument-label">
                <span>PIANO</span>
                <span>CHORD TONES</span>
              </div>
              <Piano chord={selected} />
            </div>
            <div className="instrument">
              <div className="instrument-label">
                <span>GUITAR</span>
                <span>STANDARD · E A D G B E</span>
              </div>
              <Guitar chord={selected} />
            </div>
          </div>
        </section>
        {error && (
          <p className="audio-error" role="alert">
            {error}
          </p>
        )}
      </main>
      <section
        ref={trayRef}
        className={`tray enter ${drag ? "dragging" : ""} ${drag?.over ? "over" : ""}`}
        aria-label="Temporary progression tray"
      >
        <div className="tray-heading">
          <h2>
            <AudioLines size={16} /> Your little progression{" "}
            <span>
              {tray.length ? String(tray.length).padStart(2, "0") : ""}
            </span>
          </h2>
          {tray.length > 0 ? (
            <button
              className="clear"
              onClick={() => {
                setTray([]);
                setAnnouncement("Tray cleared");
              }}
              aria-label="Clear tray"
            >
              <Trash2 size={13} /> Clear
            </button>
          ) : (
            <span className="temporary">JUST FOR NOW</span>
          )}
        </div>
        <div className="tray-content">
          {tray.length === 0 ? (
            <div className="tray-empty">
              <span className="drop-icon">
                <Plus size={19} />
              </span>
              <p>
                Drag a chord here to keep it
                <span>Collect a few. See where they take you.</span>
              </p>
            </div>
          ) : (
            <ol>
              {tray.map((item, i) => (
                <li key={item.id} className={`tray-item ${item.chord.quality}`}>
                  <button
                    onClick={() => play(item.chord)}
                    aria-label={`Play ${chordName(item.chord)} from tray`}
                  >
                    <small>{String(i + 1).padStart(2, "0")}</small>
                    <b>{chordName(item.chord)}</b>
                    <span>{item.chord.quality}</span>
                  </button>
                  <button
                    className="remove"
                    aria-label={`Remove ${chordName(item.chord)} from tray`}
                    onClick={(e) => {
                      const itemElement = e.currentTarget.closest("li");
                      if (itemElement) remove(item.id, itemElement);
                    }}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="tray-footer">
          <span>
            {drag
              ? "Release over the tray to keep this chord"
              : "Tap to listen · drag from the layout to collect"}
          </span>
          <span>NOTHING SAVED FOREVER.</span>
        </div>
      </section>
      {drag && (
        <div
          className={`drag-ghost ${drag.chord.quality}`}
          style={{ left: drag.x, top: drag.y }}
        >
          {chordName(drag.chord)}
          <Plus size={14} />
        </div>
      )}
      <div className="sr-only" role="status">
        {announcement}
      </div>
      <footer className="enter">
        <span>Less thinking. More listening.</span>
        <span>THE TONNETZ EXPLORER</span>
      </footer>
    </div>
  );
}

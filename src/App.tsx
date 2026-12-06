import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Plus, X, Volume2, ArrowDown, Trash2, Piano, Guitar, Check, Play, GripVertical } from "lucide-react";
import {
  chordId,
  chordName,
  chordNoteName,
  chordRole,
  chordRoles,
  rootName,
  noteName,
  pitchClasses,
  points,
  mod,
  tiles,
  type Chord,
} from "./music";
import { closeAudio, playNotes } from "./audio";
import { Instruments } from "./Instruments";
import { TrayVoicing } from "./TrayVoicing";
import { ThemeSelector } from "./ThemeSelector";
import { focusStops, guitarVoicing, noteWithOctave, playbackNotes, type PlaybackInstrument } from "./voicings";
gsap.registerPlugin(useGSAP);
type Saved = { id: number; chord: Chord };
type Drag = { chord: Chord; x: number; y: number; over: boolean };
type Reorder = { id: number; from: number; to: number; moved: boolean; y: number; left: number; width: number };
const initial: Chord = { root: 0, quality: "major" };
export default function App() {
  const root = useRef<HTMLDivElement>(null),
    trayRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<Chord>(initial),
    [tray, setTray] = useState<Saved[]>([]);
  const selectedTile = tiles.find(({ chord }) => chordId(chord) === chordId(selected));
  const [drag, setDrag] = useState<Drag | null>(null),
    [error, setError] = useState(""),
    [announcement, setAnnouncement] = useState("");
  const [position, setPosition] = useState(0);
  const [instrument, setInstrument] = useState<PlaybackInstrument>("piano");
  const [layerIds, setLayerIds] = useState<Set<number>>(() => new Set());
  const [reorder, setReorder] = useState<Reorder | null>(null);
  const reorderRef = useRef<Reorder | null>(null);
  const reorderStart = useRef(0);
  const reorderFrame = useRef<number | null>(null);
  const nextId = useRef(0),
    gesture = useRef<{
      chord: Chord;
      startX: number;
      startY: number;
      moved: boolean;
    } | null>(null);
  const suppressClick = useRef(false);
  const noteOctave = position === 0 ? 4 : focusStops[position].kind === "position"
    ? focusStops[position].octave : 4;
  const noteMidi = (pitch: number) => (noteOctave + 1) * 12 + mod(pitch);
  const nearestNote = (svg: SVGSVGElement, x: number, y: number) => {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const at = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    let nearest: number | null = null;
    let distance = Infinity;
    points.forEach((point, index) => {
      const projected = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      const pixels = Math.hypot(projected.x - x, projected.y - y);
      if (pixels < distance) {
        distance = pixels;
        nearest = index;
      }
    });
    const box = svg.viewBox.baseVal;
    if (at.x < box.x || at.y < box.y || at.x > box.x + box.width || at.y > box.y + box.height)
      return null;
    return distance <= 18 ? nearest : null;
  };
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
        gsap.from(".lattice-note .note-disc", {
          scale: 0.5,
          transformOrigin: "50% 50%",
          duration: 0.3,
          stagger: { each: 0.025, from: "center" },
          ease: "back.out(2)",
          clearProps: "transform",
        });
      });
      return () => media.revert();
    },
    { scope: root },
  );
  useEffect(() => () => closeAudio(), []);
  const motion = () =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const playSound = (notes: readonly number[], gainScale = 1) => {
    setError("");
    void playNotes(notes, gainScale).catch(() =>
      setError("Sound could not start. Tap again to try."),
    );
  };
  const toggleLayer = (item: Saved) => {
    const selected = !layerIds.has(item.id);
    setLayerIds((ids) => {
      const next = new Set(ids);
      if (selected) next.add(item.id);
      else next.delete(item.id);
      return next;
    });
    setAnnouncement(`${chordName(item.chord)} ${selected ? "added to" : "removed from"} layers`);
  };
  const playLayers = () => {
    const chords = tray.filter((item) => layerIds.has(item.id));
    if (chords.length < 2) return;
    const notes = [...new Set(chords.flatMap((item) => playbackNotes(item.chord, focusStops[position], instrument)))];
    playSound(notes, Math.min(1, Math.sqrt(3 / notes.length)));
    setAnnouncement(`Playing ${chords.length} chords together`);
  };
  const playLatticeNote = contextSafe((index: number) => {
    playSound([noteMidi(points[index].pitch)]);
    if (motion()) {
      const circle = root.current?.querySelector<SVGCircleElement>(`[data-point-index="${index}"] .note-disc`);
      if (circle) gsap.fromTo(circle, { scale: 1.55, transformOrigin: "50% 50%" },
        { scale: 1, duration: 0.28, ease: "back.out(2)", overwrite: "auto", clearProps: "transform" });
      const wave = root.current?.querySelector<SVGCircleElement>(`[data-point-index="${index}"] .note-wave`);
      if (wave) gsap.fromTo(wave, { scale: 1, opacity: 0.7, transformOrigin: "50% 50%" },
        { scale: 2.6, opacity: 0, duration: 0.5, ease: "power2.out", overwrite: "auto", clearProps: "transform,opacity" });
    }
  });
  const sound = (
    chord: Chord,
    nextPosition: number,
    nextInstrument: PlaybackInstrument,
  ) => {
    playSound(playbackNotes(chord, focusStops[nextPosition], nextInstrument));
  };
  const changePosition = (nextPosition: number) => {
    setPosition(nextPosition);
    sound(selected, nextPosition, instrument);
  };
  const play = contextSafe((chord: Chord) => {
    setSelected(chord);
    sound(chord, position, instrument);
    if (motion())
      gsap.fromTo(
        ".selected-name",
        { y: 3 },
        { y: 0, duration: 0.3, overwrite: "auto" },
      );
    if (motion()) {
      const polygon = root.current?.querySelector<SVGPolygonElement>(`.tile[data-chord-id="${chordId(chord)}"] polygon`);
      if (polygon) gsap.fromTo(polygon, { scale: 0.94, transformOrigin: "50% 50%" },
        { scale: 1, duration: 0.3, ease: "back.out(2)", overwrite: "auto", clearProps: "transform" });
      const wave = root.current?.querySelector<SVGPolygonElement>(`.tile[data-chord-id="${chordId(chord)}"] .chord-wave`);
      if (wave) gsap.fromTo(wave, { scale: 1, opacity: 0.65, transformOrigin: "50% 50%" },
        { scale: 1.18, opacity: 0, duration: 0.42, ease: "power2.out", overwrite: "auto", clearProps: "transform,opacity" });
    }
  });
  const add = contextSafe((chord: Chord) => {
    const id = nextId.current++;
    setTray((items) => [...items, { id, chord }]);
    setAnnouncement(`${chordName(chord)} added to tray`);
    if (motion() && trayRef.current) {
      const styles = getComputedStyle(trayRef.current);
      gsap.fromTo(
        trayRef.current,
        { borderColor: styles.getPropertyValue("--focus").trim() },
        { borderColor: styles.getPropertyValue("--border").trim(), duration: 0.7, overwrite: "auto", clearProps: "borderColor" },
      );
    }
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
    { scope: root, dependencies: [nextId.current] },
  );
  useGSAP(
    () => {
      if (!motion()) return;
      gsap.fromTo(".tone-list b, .piano .lit, .guitar .voicing-note",
        { opacity: 0.55 },
        { opacity: 1, duration: 0.28, stagger: 0.018, overwrite: "auto", clearProps: "opacity" });
    },
    { scope: root, dependencies: [chordId(selected), position, instrument], revertOnUpdate: true },
  );
  const remove = contextSafe((id: number, element: HTMLElement) => {
    setLayerIds((ids) => {
      const next = new Set(ids);
      next.delete(id);
      return next;
    });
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
  const moveSaved = (id: number, to: number) => {
    const from = tray.findIndex((item) => item.id === id);
    if (from < 0 || to < 0 || to >= tray.length || from === to) return;
    setTray((items) => {
      const next = [...items];
      const current = next.findIndex((item) => item.id === id);
      if (current < 0) return items;
      next.splice(to, 0, next.splice(current, 1)[0]);
      return next;
    });
    setAnnouncement(`${chordName(tray[from].chord)} moved to position ${to + 1}`);
  };
  const startReorder = (event: PointerEvent<HTMLButtonElement>, id: number, index: number) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const card = event.currentTarget.closest("li")?.getBoundingClientRect();
    if (!card) return;
    reorderStart.current = event.clientY;
    reorderRef.current = { id, from: index, to: index, moved: false, y: event.clientY, left: card.left, width: card.width };
  };
  const stopReorderScroll = () => {
    if (reorderFrame.current !== null) cancelAnimationFrame(reorderFrame.current);
    reorderFrame.current = null;
  };
  const updateDropTarget = (list: HTMLOListElement, y: number) => {
    const current = reorderRef.current;
    if (!current) return;
    const cards = [...list.children] as HTMLElement[];
    const insertion = cards.findIndex((card) => y < card.getBoundingClientRect().top + card.getBoundingClientRect().height / 2);
    const to = Math.max(0, Math.min(cards.length - 1, (insertion < 0 ? cards.length : insertion) - (current.from < (insertion < 0 ? cards.length : insertion) ? 1 : 0)));
    reorderRef.current = { ...current, to, y, moved: true };
    setReorder(reorderRef.current);
  };
  const scrollReorder = (list: HTMLOListElement, y: number) => {
    const scroll = list.parentElement ?? list;
    const bounds = scroll.getBoundingClientRect();
    const direction = y < bounds.top + 28 ? -1 : y > bounds.bottom - 28 ? 1 : 0;
    if (!direction || !reorderRef.current) return;
    const before = scroll.scrollTop;
    scroll.scrollTop += direction * 8;
    if (scroll.scrollTop === before) return;
    updateDropTarget(list, y);
    reorderFrame.current = requestAnimationFrame(() => scrollReorder(list, y));
  };
  const updateReorder = (event: PointerEvent<HTMLButtonElement>) => {
    const current = reorderRef.current;
    if (!current || (!current.moved && Math.abs(event.clientY - reorderStart.current) <= 6)) return;
    const list = event.currentTarget.closest("ol");
    if (!list) return;
    updateDropTarget(list, event.clientY);
    stopReorderScroll();
    reorderFrame.current = requestAnimationFrame(() => scrollReorder(list, event.clientY));
  };
  const finishReorder = () => {
    stopReorderScroll();
    const current = reorderRef.current;
    if (current?.moved) moveSaved(current.id, current.to);
    reorderRef.current = null;
    setReorder(null);
  };
  const keyReorder = (event: KeyboardEvent<HTMLButtonElement>, id: number, index: number) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    moveSaved(id, index + (event.key === "ArrowDown" ? 1 : -1));
  };
  const cardVoicing = (chord: Chord) => {
    const focus = focusStops[position];
    if (instrument === "piano")
      return playbackNotes(chord, focus, instrument).map((midi) => noteWithOctave(chord, midi)).join(", ");
    const range = focus.kind === "position" ? focus.range : { min: 0, max: 4 };
    return guitarVoicing(chord, range).map(({ string, fret }) => `string ${string + 1} fret ${fret}`).join(", ");
  };
  const draggedSaved = reorder && tray.find((item) => item.id === reorder.id);
  function pointerDown(event: PointerEvent<SVGGElement>, chord: Chord) {
    if (event.button !== 0) return;
    if (nearestNote(event.currentTarget.ownerSVGElement!, event.clientX, event.clientY) !== null) return;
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
  const pressControl = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    if (!motion() || !(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button) gsap.to(button, { scale: 0.96, duration: 0.14, overwrite: "auto" });
  });
  const releaseControl = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button) gsap.to(button, { scale: 1, duration: 0.2, overwrite: "auto", clearProps: "transform" });
  });
  const cancelControl = contextSafe((event: PointerEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button) gsap.set(button, { clearProps: "transform" });
  });
  return (
    <div ref={root} className={`app ${selected.quality}`}
      onPointerDown={pressControl}
      onPointerUp={releaseControl}
      onPointerCancel={cancelControl}>
      <header className="enter">
        <ThemeSelector />
        <details className="help">
          <summary>Help</summary>
          <p>
            Tap a note to hear it alone, or a triangle to hear its chord. Each neighbor shares a note. Use
            Position to hear the highlighted voicing on your chosen instrument.
            In All, playback uses a low-position voicing. Keep a chord with + or drag it into your progression, then tap to
            replay. Select two or more chords in the tray and tap Play together to hear them at once.
          </p>
        </details>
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
          <p>Tap a note or chord. Find a feeling. Keep what resonates.</p>
        </div>
        <div className="playing-area">
          <section
            className="explorer enter"
            aria-label="Tonnetz chord explorer"
          >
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
              aria-label="Tonnetz, tap a note to hear it alone or a triangle to hear its chord"
            >
              {tiles.map((tile) => (
                <g
                  key={chordId(tile.chord)}
                  data-chord-id={chordId(tile.chord)}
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
                  onClick={(event) => {
                    if (!suppressClick.current) {
                      const note = event.detail > 0
                        ? nearestNote(event.currentTarget.ownerSVGElement!, event.clientX, event.clientY)
                        : null;
                      if (note !== null) playLatticeNote(note);
                      else play(tile.chord);
                    }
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
                  <polygon className="chord-wave"
                    points={tile.vertices.map((p) => `${p.x},${p.y}`).join(" ")}
                    aria-hidden="true" />
                  <text x={tile.x} y={tile.y + 6}>
                    {chordName(tile.chord)}
                  </text>
                </g>
              ))}
              <g className="lattice-notes">
                {points.map((p, i) => {
                  const tone = selectedTile?.vertices.some(({ x, y }) => x === p.x && y === p.y)
                    ? chordRole(selected, p.pitch)
                    : undefined;
                  return (
                    <g key={i} className="lattice-note" data-point-index={i} data-tone={tone}
                      role="button" tabIndex={0}
                      aria-label={`Play ${noteName(p.pitch)}${noteOctave} note`}
                      aria-description={tone ? `Selected chord ${tone}` : undefined}
                      onClick={(event) => { event.stopPropagation(); playLatticeNote(i); }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault(); event.stopPropagation(); playLatticeNote(i);
                        }
                      }}>
                      <circle className="note-hit" cx={p.x} cy={p.y} r="18" />
                      <circle className="note-wave" cx={p.x} cy={p.y} r="16" aria-hidden="true" />
                      <circle className="note-disc" cx={p.x} cy={p.y} r="16" />
                      <text x={p.x} y={p.y + 5}>
                        {noteName(p.pitch)}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
            <div className="layout-caption">
              <span>
                Tap a vertex for one note. Tap inside a triangle for its chord.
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
                  <span key={p} data-tone={chordRoles[i]}>
                    <b>{chordNoteName(selected, p)}</b>
                    <small>{chordRoles[i]}</small>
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
            <div className="instrument-controls">
              <div
                className="playback-instrument"
                role="group"
                aria-label="Playback instrument"
              >
                <span>Play</span>
                {(["piano", "guitar"] satisfies PlaybackInstrument[]).map(
                  (choice) => (
                    <button
                      key={choice}
                      type="button"
                      aria-label={choice === "piano" ? "Piano" : "Guitar"}
                      aria-pressed={instrument === choice}
                      onClick={() => {
                        setInstrument(choice);
                        sound(selected, position, choice);
                      }}
                    >
                      {choice === "piano" ? <Piano size={20} aria-hidden="true" /> : <Guitar size={20} aria-hidden="true" />}
                    </button>
                  ),
                )}
              </div>
              <div className="position-control">
                <div className="position-caption">
                  <label htmlFor="instrument-focus">Position</label>
                  <output htmlFor="instrument-focus" aria-hidden="true">
                    {focusStops[position].label}
                  </output>
                </div>
                <input
                  id="instrument-focus"
                  type="range"
                  min="0"
                  max={focusStops.length - 1}
                  step="1"
                  value={position}
                  aria-label="Instrument focus"
                  aria-valuetext={focusStops[position].label}
                  onChange={(event) =>
                    changePosition(event.currentTarget.valueAsNumber)
                  }
                />
              </div>
            </div>
            <Instruments
              chord={selected}
              position={position}
              onPlayNote={(midi) => playSound([midi])}
              onPlayChord={(clickedInstrument) =>
                sound(selected, position, clickedInstrument)
              }
            />
          </section>
        </div>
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
        {tray.length > 0 && (
          <div className="tray-actions">
              <button className="play-together" type="button" disabled={layerIds.size < 2}
                onClick={playLayers} aria-label={`Play ${layerIds.size} selected ${layerIds.size === 1 ? "chord" : "chords"} together`}>
                <Play size={13} aria-hidden="true" /> Play together
              </button>
              <button
                className="clear"
                onClick={() => {
                  setTray([]);
                  setLayerIds(new Set());
                  setAnnouncement("Tray cleared");
                }}
                aria-label="Clear tray"
              >
                <Trash2 size={13} /> Clear
              </button>
          </div>
        )}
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
                <li key={item.id} className={`tray-item ${item.chord.quality}${reorder?.id === item.id ? " reordering" : ""}${reorder?.to === i && reorder.from !== i ? ` reorder-${reorder.from < i ? "after" : "before"}` : ""}`}>
                  <button
                    onClick={() => play(item.chord)}
                    aria-label={`Play ${chordName(item.chord)} from tray`}
                    aria-description={`${instrument}, ${focusStops[position].label} position: ${cardVoicing(item.chord)}`}
                  >
                    <small>{String(i + 1).padStart(2, "0")}</small>
                    <b>{chordName(item.chord)}</b>
                    <TrayVoicing chord={item.chord} position={position} instrument={instrument} />
                  </button>
                  <button className="layer-toggle" type="button"
                    aria-label={`${layerIds.has(item.id) ? "Remove" : "Add"} ${chordName(item.chord)} ${String(i + 1)} ${layerIds.has(item.id) ? "from" : "to"} layers`}
                    aria-pressed={layerIds.has(item.id)} onClick={() => toggleLayer(item)}>
                    {layerIds.has(item.id) ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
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
                  <button className="reorder-handle" type="button"
                    aria-label={`Move ${chordName(item.chord)} ${i + 1}`}
                    aria-description="Drag to reorder, or press Up or Down arrow"
                    onPointerDown={(event) => startReorder(event, item.id, i)}
                    onPointerMove={updateReorder}
                    onPointerUp={finishReorder}
                    onPointerCancel={() => { stopReorderScroll(); reorderRef.current = null; setReorder(null); }}
                    onKeyDown={(event) => keyReorder(event, item.id, i)}>
                    <GripVertical size={16} aria-hidden="true" />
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
      {reorder?.moved && draggedSaved && (
        <div className={`reorder-preview ${draggedSaved.chord.quality}`} aria-hidden="true"
          style={{ left: reorder.left, top: reorder.y - 24, width: reorder.width }}>
          <b>{chordName(draggedSaved.chord)}</b>
          <TrayVoicing chord={draggedSaved.chord} position={position} instrument={instrument} />
          <GripVertical size={18} />
        </div>
      )}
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

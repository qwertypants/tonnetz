import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

const themes = [
  { id: "ember", name: "Ember" },
  { id: "ocean", name: "Ocean" },
  { id: "forest", name: "Forest" },
  { id: "orchid", name: "Orchid" },
  { id: "dusk", name: "Dusk" },
] as const;
type ThemeId = (typeof themes)[number]["id"];
const storageKey = "tonnetz.theme";

function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
}

export function restoreTheme() {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(storageKey);
  } catch {
    // Storage may be disabled.
  }
  applyTheme(themes.find(({ id }) => id === stored)?.id ?? "ember");
}

export function ThemeSelector() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  function closeAndFocusTitle() {
    setOpen(false);
    title.current?.focus();
  }

  function chooseTheme(id: ThemeId) {
    applyTheme(id);
    setTheme(id);
    try {
      window.localStorage.setItem(storageKey, id);
    } catch {
      // The new theme still applies for this session.
    }
    closeAndFocusTitle();
  }

  return (
    <div
      className="theme-selector"
      ref={container}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          closeAndFocusTitle();
        }
      }}
    >
      <button
        type="button"
        className="brand"
        ref={title}
        aria-label="Tonnetz themes"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <span className="brand-mark" aria-hidden="true">△</span> tonnetz
        <span className="brand-dot" aria-hidden="true">.</span>
        <ChevronDown className="theme-chevron" size={14} aria-hidden="true" />
      </button>
      <div id={panelId} className="theme-panel" role="group" aria-label="Color theme" hidden={!open}>
        {themes.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className="theme-option"
            aria-pressed={theme === id}
            onClick={() => chooseTheme(id)}
          >
            <span>{name}</span>
            <span className="theme-swatches" data-theme={id} aria-hidden="true">
              <span /><span /><span />
            </span>
            {theme === id && <Check className="theme-check" size={15} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}

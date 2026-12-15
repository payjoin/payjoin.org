import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { Engine, Kind } from "./engine";
import styles from "./styles.module.css";

/**
 * A field of guilloche or dazzle lines behind a section. The server renders it as a still image
 * (styles.module.css), which is all a visitor without JavaScript or WebGL2, or with reduced
 * motion, ever sees. The code that moves it loads on the visitor's first pointer move or scroll,
 * since nothing moves before then anyway.
 */
export function PatternField({ kind, className = "", style }: { kind: Kind; className?: string; style?: CSSProperties }) {
  return (
    <div className={`${styles.field} ${styles[kind]} ${className}`} data-pattern={kind} aria-hidden="true" style={style} />
  );
}

const PAUSE_KEY = "payjoin:patterns-paused";
const PAUSE_EVENT = "payjoin:patterns-pause";

declare global {
  interface Window {
    __patterns?: Engine;
    __patternStills?: Partial<Record<Kind, string>>;
  }
}

const readPaused = () => {
  try {
    return window.localStorage.getItem(PAUSE_KEY) === "1";
  } catch {
    return false;
  }
};

/** The divider between sections is only drawn when the page is opened with ?sep=1. */
export function useDividers() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(new URLSearchParams(window.location.search).get("sep") === "1"), []);
  return on;
}

// The divider only exists with JavaScript, so its small still image is set here rather than in
// the stylesheet, where the bundler would inline it into the CSS every page loads.
const BRAID = { backgroundImage: "url(/img/patterns/braid.webp)" };

export function Divider() {
  return <PatternField kind="braid" className={styles.divider} style={BRAID} />;
}

/**
 * Loads the pattern code for every field on the page once the visitor first moves the pointer
 * or scrolls, unless they asked for reduced motion or paused it on an earlier visit.
 */
export function usePatterns() {
  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("patterns");
    const load = () => import(/* webpackChunkName: "site-patterns" */ "./engine");
    if (query === "stills") {
      // For scripts/render-pattern-stills.mjs.
      load().then((m) => {
        window.__patternStills = m.renderStills({
          rosette: [1440, 900],
          dazzle: [1440, 900],
          bond: [1440, 240],
          braid: [720, 56],
        });
      });
      return;
    }
    if (query === "measure") {
      // For seizure-safety measurement: the caller steps every field on its own clock.
      load().then((m) => {
        window.__patterns = m.start(document, { manual: true });
      });
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let engine: Engine | null = null;
    let loading = false;
    let gone = false;
    let paused = readPaused();
    const begin = () => {
      if (loading || paused || reduced.matches) return;
      loading = true;
      detach();
      load()
        .then((m) => {
          if (gone) return;
          engine = m.start(document);
          engine.pause(paused);
        })
        .catch(() => {
          // The still images stay.
        });
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "touch") begin();
    };
    const detach = () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", begin);
    };
    const onPause = (e: Event) => {
      paused = (e as CustomEvent<boolean>).detail;
      if (engine) engine.pause(paused);
      else begin();
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", begin, { passive: true });
    window.addEventListener(PAUSE_EVENT, onPause);
    return () => {
      gone = true;
      detach();
      window.removeEventListener(PAUSE_EVENT, onPause);
      engine?.stop();
    };
  }, []);
}

/** Stops and restarts the line motion; the choice is kept for later visits. */
export function PauseButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<"hidden" | "playing" | "paused">("hidden");
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setState(reduced.matches ? "hidden" : readPaused() ? "paused" : "playing");
    sync();
    reduced.addEventListener("change", sync);
    return () => reduced.removeEventListener("change", sync);
  }, []);
  if (state === "hidden") return null;
  const paused = state === "paused";
  return (
    <button
      type="button"
      className={`${styles.pause} ${className}`}
      onClick={() => {
        try {
          if (paused) window.localStorage.removeItem(PAUSE_KEY);
          else window.localStorage.setItem(PAUSE_KEY, "1");
        } catch {
          // Without storage the choice lasts for this page only.
        }
        setState(paused ? "playing" : "paused");
        window.dispatchEvent(new CustomEvent(PAUSE_EVENT, { detail: !paused }));
      }}
    >
      {paused ? "Play motion" : "Pause motion"}
    </button>
  );
}

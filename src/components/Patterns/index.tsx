import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { Engine, Kind } from "./engine";
import styles from "./styles.module.css";

/**
 * A field of line patterns behind a section. The server renders it as a still image
 * (styles.module.css), which is all a visitor without JavaScript or WebGL2, or with reduced
 * motion, ever sees. The code that moves it loads on the visitor's first pointer move or scroll,
 * since nothing moves before then anyway.
 */
export function PatternField({
  kind,
  className = "",
  style,
}: {
  kind: Kind;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`${styles.field} ${styles[kind]} ${className}`}
      data-pattern={kind}
      aria-hidden="true"
      style={style}
    />
  );
}

declare global {
  interface Window {
    __patterns?: Engine;
    __patternStills?: Partial<Record<Kind, string>>;
  }
}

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
 * Loads the pattern code for every moving field on the page once the visitor first moves the
 * pointer or scrolls, unless they asked for reduced motion.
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
    // Travel made while the code loads is handed to it, so the move that loads it also moves the lines.
    let travel = 0;
    let at = 0;
    let px: number | null = null;
    let py = 0;
    let lastY = window.scrollY;
    const begin = () => {
      if (loading || reduced.matches) return;
      loading = true;
      load()
        .then((m) => {
          detach();
          if (gone) return;
          engine = m.start(document, { travel: document.hidden ? 0 : travel, at });
        })
        .catch(() => {
          // The still images stay.
          detach();
        });
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (px !== null) travel += Math.hypot(e.clientX - px, e.clientY - py);
      px = e.clientX;
      py = e.clientY;
      at = performance.now();
      begin();
    };
    const onScroll = () => {
      travel += Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      at = performance.now();
      begin();
    };
    const detach = () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      gone = true;
      detach();
      engine?.stop();
    };
  }, []);
}

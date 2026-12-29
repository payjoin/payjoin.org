import {
  Component,
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { Board, Drawing, OfferFace, offerClass, offerLabel, StaticScenes } from "./Drawing";
import { scenes } from "./story";
import styles from "./styles.module.css";

const LiveDemo = lazy(() => import(/* webpackChunkName: "site-demo" */ "./LiveDemo"));

/**
 * What the visitor did to the still scene before the live demo replaced it, so the live demo
 * can carry on from there instead of dropping a press or the keyboard's place.
 */
export type Handoff = { add: boolean; byKeyboard: boolean; focus: boolean };

/**
 * The first scene, drawn without the code that makes it move. It is what the server renders and
 * what shows until the live demo has loaded, in the same layout, so nothing jumps when it does.
 */
function StillDemo({ handoff, onTouch, failed }: { handoff?: Handoff; onTouch?: () => void; failed?: boolean }) {
  const first = scenes[0];
  const offerRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const offer = offerRef.current;
    return () => {
      // Runs while the button is still in the page, as the live demo takes its place.
      if (handoff && offer && document.activeElement === offer) handoff.focus = true;
    };
  }, [handoff]);

  return (
    <>
      <Board
        scenes={scenes}
        scene={first}
        wallet={
          first.offer && (
            <button
              type="button"
              className={offerClass(first.offer)}
              aria-label={offerLabel(first.offer)}
              ref={offerRef}
              onClick={(event) => {
                if (handoff) {
                  handoff.add = true;
                  // detail is 0 for a click made with the keyboard.
                  handoff.byKeyboard = event.detail === 0;
                }
                onTouch?.();
              }}
            >
              <OfferFace offer={first.offer} />
            </button>
          )
        }
      >
        <Drawing scene={first} view="named" layer="named" />
      </Board>
      {failed && (
        <p className={styles.caveat} role="status">
          The rest of the demo could not be loaded. Reload the page to try again.
        </p>
      )}
    </>
  );
}

class DemoErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <StillDemo failed /> : this.props.children;
  }
}

export default function SiteDemo() {
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const handoff = useRef<Handoff>({ add: false, byKeyboard: false, focus: false }).current;
  // A transition keeps the still scene, and its button, in place until the live demo is ready.
  const load = useCallback(() => startTransition(() => setShouldLoad(true)), []);

  // The demo's code is fetched when the section is about to scroll into view, not with the page.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || shouldLoad) return;
    if (!("IntersectionObserver" in window)) {
      load();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load();
      },
      { rootMargin: "600px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [load, shouldLoad]);

  return (
    <section
      ref={sectionRef}
      id="try-a-payjoin"
      className={styles.section}
      aria-labelledby="site-demo-title"
      onFocusCapture={load}
      onPointerEnter={load}
    >
      <div className={styles.inner}>
        <h1 id="site-demo-title" className={`pj-title ${styles.title}`}>
          Try a Payjoin
        </h1>
        <noscript>
          <style>{`.${styles.live}{display:none}`}</style>
          <StaticScenes scenes={scenes} />
        </noscript>
        <div className={styles.live}>
          <DemoErrorBoundary>
            <Suspense fallback={<StillDemo />}>
              {shouldLoad ? (
                <LiveDemo handoff={handoff} />
              ) : (
                <StillDemo handoff={handoff} onTouch={load} />
              )}
            </Suspense>
          </DemoErrorBoundary>
        </div>
      </div>
    </section>
  );
}

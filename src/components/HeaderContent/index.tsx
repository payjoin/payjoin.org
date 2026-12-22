import type { MouseEvent } from "react";
import { DEMO_ID, OPEN_DEMO_EVENT } from "../SiteDemo";
import { PatternField } from "../Patterns";
import styles from "./styles.module.css";

// The link is a plain fragment, so without JavaScript the browser jumps to the demo. With it,
// the demo is also told to load and start from its first scene.
function openDemo(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const section = document.getElementById(DEMO_ID);
  if (!section) return;
  event.preventDefault();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  if (window.location.hash !== `#${DEMO_ID}`) window.history.pushState(null, "", `#${DEMO_ID}`);
  window.dispatchEvent(new Event(OPEN_DEMO_EVENT));
}

export default function HeaderContent() {
  return (
    <section className={styles.hero}>
      <PatternField kind="rosette" />
      <div className={`pj-grid ${styles.inner}`}>
        <div className={styles.copy}>
          <img src="/svg/monad.svg" alt="Payjoin" width="56" height="56" className={styles.mark} />
          <h1 className={`pj-title ${styles.headline}`}>Make one transaction do the work of two.</h1>
          <p className={styles.body}>
            When sender and receiver cooperate on a transaction, the receiver can add its own coins and outgoing transfers. Both keep full records, and external observers can no longer assume every input is the sender's.
          </p>
          <div className={styles.actions}>
            <a href={`#${DEMO_ID}`} onClick={openDemo} className="pj-btn pj-squircle">
              Try a Payjoin
            </a>
            <a href="/integrate" className={`pj-more ${styles.second}`}>
              Integrate with your AI
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

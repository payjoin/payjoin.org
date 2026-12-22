import { DEMO_PATH } from "../SiteDemo/path";
import { PatternField } from "../Patterns";
import styles from "./styles.module.css";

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
            {/* The id is the demo's old address on this page, for visitors without JavaScript. */}
            <a href={DEMO_PATH} id="try-a-payjoin" className="pj-btn pj-squircle">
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

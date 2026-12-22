import type { CSSProperties } from "react";
import { batched, payjoin, saved, savedPercent, separate, size, total, type Approach, type Transaction } from "./story";
import styles from "./styles.module.css";

/** Every row is drawn on one scale: the longest row is the full width. */
const scale = total(separate);
const share = (vbytes: number) => ({ "--share": vbytes / scale }) as CSSProperties;

function Arrow({ incoming }: { incoming?: boolean }) {
  return (
    <svg className={incoming ? styles.deposit : undefined} viewBox="0 0 20 28" aria-hidden="true">
      <path d="M10 26V3M2 11l8-8 8 8" fill="none" stroke="currentColor" strokeWidth="2.3" />
    </svg>
  );
}

const words = ["no", "one", "two", "three"];

function describe(transaction: Transaction) {
  const { deposits, withdrawals } = transaction;
  const parts = [
    deposits > 0 && `${words[deposits]} deposit`,
    withdrawals > 0 && `${words[withdrawals]} withdrawal${withdrawals > 1 ? "s" : ""}`,
  ].filter(Boolean);
  return `${parts.join(" and ")}, ${size(transaction)} virtual bytes`;
}

function Row({ approach, best }: { approach: Approach; best?: boolean }) {
  const { name, transactions } = approach;
  return (
    <li className={best ? `${styles.row} ${styles.best}` : styles.row}>
      <div className={styles.label}>
        <h3>{name}</h3>
        <span>
          {transactions.length} transaction{transactions.length > 1 && "s"}
        </span>
      </div>
      <div className={styles.track}>
        {transactions.map((transaction, index) => (
          <div
            key={index}
            className={styles.box}
            style={share(size(transaction))}
            role="img"
            aria-label={describe(transaction)}
          >
            <span className={styles.arrows}>
              {transaction.deposits > 0 && <Arrow incoming />}
              {Array.from({ length: transaction.withdrawals }, (_, arrow) => (
                <Arrow key={arrow} />
              ))}
            </span>
            {size(transaction)}
          </div>
        ))}
        {best && (
          <span className={styles.saved} style={share(saved)}>
            <span>{saved} vB saved</span>
          </span>
        )}
      </div>
      <span className={styles.total}>{total(approach)} vB</span>
    </li>
  );
}

export default function Batching() {
  return (
    <section className={`pj-grid ${styles.section}`} aria-labelledby="batching-title">
      <h2 id="batching-title" className={`pj-title ${styles.heading}`}>
        Batch withdrawals with a deposit
      </h2>
      <p className={styles.intro}>
        Receive one deposit and send three withdrawals. With Payjoin, add all three destinations to the incoming
        transaction.
      </p>
      <figure className={styles.figure}>
        <div className={styles.key} aria-hidden="true">
          <span>
            <Arrow incoming /> Deposit
          </span>
          <span>
            <Arrow /> Withdrawal
          </span>
        </div>
        {/* Safari drops the list role from lists without markers. */}
        <ol role="list" className={styles.rows}>
          <Row approach={separate} />
          <Row approach={batched} />
          <Row approach={payjoin} best />
        </ol>
        <figcaption>
          Each box is one transaction, as wide as its size in vB. Sizes are calculated for native SegWit (P2WPKH)
          coins: 10.5 vB, plus 68 for each input and 31 for each output, rounded up.
        </figcaption>
      </figure>
      <p className={`pj-subtitle ${styles.result}`}>
        Use {savedPercent}% less block space than batching in this example.
      </p>
      <a href="/docs/how-payjoin-saves" className={`pj-more ${styles.more}`}>
        Learn how Payjoin saves
      </a>
    </section>
  );
}

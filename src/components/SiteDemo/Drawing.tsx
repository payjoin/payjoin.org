import clsx from "clsx";
import type { ReactNode, Ref } from "react";

import { AMOUNT, CAVEAT, sats, spoken, type Coin, type Owner, type Run, type Scene } from "./story";
import styles from "./styles.module.css";

/** `named` is what happened. `chain` is what the chain records: amounts without names or owners. */
export type View = "named" | "chain";

const ownerClass: Record<Owner, string> = {
  sender: styles.sender,
  receiver: styles.you,
  payee: styles.payee,
};

/**
 * Text with its amounts shown as written and given their spoken form, which is the one assistive
 * technology gets.
 */
export function Spoken({ text }: { text: string }) {
  return (
    <>
      {text.split(AMOUNT).map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : (
          <span key={index}>
            <span aria-hidden="true">{part}</span>
            <span className={styles.unseen}>{spoken(part)}</span>
          </span>
        ),
      )}
    </>
  );
}

function Box({ coin, view, sat }: { coin: Coin; view: View; sat: number }) {
  return (
    <div
      className={clsx(
        styles.box,
        view === "named" && ownerClass[coin.owner],
        coin.marked && styles.marked,
      )}
      data-coin={coin.id}
    >
      <b>
        <Spoken text={sats(sat)} />
      </b>
      <span className={styles.who}>{coin.label}</span>
    </div>
  );
}

/** Inputs that share an owner, with the bracket that says so. */
function ownerGroups(inputs: Coin[]): Coin[][] {
  const groups: Coin[][] = [];
  for (const coin of inputs) {
    const last = groups[groups.length - 1];
    if (last && last[0].owner === coin.owner) last.push(coin);
    else groups.push([coin]);
  }
  return groups;
}

type DrawingProps = {
  scene: Scene;
  view: View;
  /** Amounts to show instead of the scene's own, while they roll to a new value. */
  amounts?: Record<string, number>;
  className?: string;
  /** Not for assistive technology: a copy that reserves space or repeats the named drawing. */
  hidden?: boolean;
  /** Marks a copy the visitor can see, so code that animates a box can find it. */
  layer?: View;
};

/**
 * One transaction: inputs on the left, outputs on the right. Both views have the same geometry,
 * so one can be laid exactly over the other.
 */
export function Drawing({ scene, view, amounts, className, hidden, layer }: DrawingProps) {
  const sat = (id: string, own: number) => amounts?.[id] ?? own;
  // The chain records no owners, so the usual reading puts one bracket around every input.
  const groups = view === "chain" ? [scene.inputs] : ownerGroups(scene.inputs);
  return (
    <div
      className={clsx(styles.tx, view === "chain" && styles.chain, className)}
      role={hidden ? undefined : "group"}
      aria-label={hidden ? undefined : "The transaction"}
      aria-hidden={hidden || undefined}
      data-layer={layer}
    >
      <div className={clsx(styles.col, styles.inputs)}>
        <p className={styles.head}>Inputs</p>
        {groups.map((group) => (
          <div
            key={group[0].id}
            className={clsx(styles.group, view === "named" && ownerClass[group[0].owner])}
          >
            {group.map((coin) => (
              <Box key={coin.id} coin={coin} view={view} sat={sat(coin.id, coin.sat)} />
            ))}
          </div>
        ))}
        {scene.inputSlot && (
          <div className={styles.slot} data-slot>
            {scene.inputSlot}
          </div>
        )}
        <p className={styles.under}>
          <span className={styles.question}>One owner?</span>{" "}
          <span className={styles.verdict}>{scene.verdict}</span>
        </p>
      </div>
      <div className={styles.col}>
        <p className={styles.head}>Outputs</p>
        {scene.outputs.map((coin) => (
          <Box key={coin.id} coin={coin} view={view} sat={sat(coin.id, coin.sat)} />
        ))}
        {scene.outputSlot && (
          <div className={styles.slot} data-slot>
            {scene.outputSlot}
          </div>
        )}
        <p className={styles.under}>
          <Spoken text={`Fee ${sats(sat("fee", scene.feeSat))}`} />
        </p>
      </div>
    </div>
  );
}

export function Reading({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((run, index) =>
        typeof run === "string" ? (
          <Spoken key={index} text={run} />
        ) : (
          <span key={index} className={clsx(styles.amount, !run.inTransaction && styles.gone)}>
            <Spoken text={run.amount} />
          </span>
        )
      )}
    </>
  );
}

/**
 * A paragraph that is as tall as its tallest alternative, so the page below it does not move
 * when the text changes.
 */
function Reserved({
  className,
  options,
  current,
  live,
}: {
  className: string;
  options: ReactNode[];
  current: ReactNode;
  live?: boolean;
}) {
  return (
    <div className={styles.reserved}>
      {options.map((option, index) => (
        <p key={index} className={clsx(className, styles.ghost)} aria-hidden="true">
          {option}
        </p>
      ))}
      <p className={className} aria-live={live ? "polite" : undefined}>
        {current}
      </p>
    </div>
  );
}

function Claim({ scene }: { scene: Scene }) {
  return (
    <>
      <Spoken text={scene.said} />
      {scene.todo && (
        <>
          {" "}
          <em>{scene.todo}</em>
        </>
      )}
    </>
  );
}

type BoardProps = {
  scenes: Scene[];
  scene: Scene;
  /** The drawing of `scene`, and anything laid over it. */
  children: ReactNode;
  /** What the visitor's wallet holds. */
  wallet: ReactNode;
  /** The loupe, when it can be moved. Without it the loupe is drawn at rest. */
  loupe?: ReactNode;
  boardRef?: Ref<HTMLDivElement>;
};

/** The demo's layout. The same markup draws the still first scene and the live demo. */
export function Board({ scenes, scene, children, wallet, loupe, boardRef }: BoardProps) {
  const tallest = scenes[scenes.length - 1];
  return (
    <>
      <Reserved
        className={styles.claim}
        options={scenes.map((each) => (
          <Claim scene={each} />
        ))}
        current={<Claim scene={scene} />}
      />
      <div className={styles.panel}>
        <div className={styles.board} ref={boardRef}>
          <div className={styles.txwrap} data-txwrap>
            {/* The last scene has every box, so it holds the height the drawing will grow to. */}
            <Drawing scene={tallest} view="named" className={styles.ghost} hidden />
            {children}
          </div>
          <div className={styles.side}>
            <div className={styles.tray}>
              <p className={styles.head}>Your wallet</p>
              {wallet}
            </div>
            <div className={styles.stand}>
              <p className={styles.head}>Analyst's loupe</p>
              <div className={styles.socket} data-socket>
                {!loupe && (
                  <span className={styles.resting}>
                    <LoupeArt />
                  </span>
                )}
              </div>
              <p className={styles.hint}>Hold it over the transaction to see what the chain records.</p>
            </div>
          </div>
          {loupe}
        </div>
        <Reserved
          className={styles.reading}
          options={scenes.map((each) => (
            <Reading runs={each.reading} />
          ))}
          current={<Reading runs={scene.reading} />}
          live
        />
        <Reserved
          className={styles.aside}
          options={scenes.map((each) => each.aside)}
          current={scene.aside}
        />
        <p className={styles.caveat}>{CAVEAT}</p>
      </div>
    </>
  );
}

/**
 * The loupe as an object: glass, a rim engraved with what it shows, and a handle. The glass is
 * 41 of the drawing's 100 units in radius; `GLASS_RADIUS` in Loupe.tsx must agree.
 */
export function LoupeArt() {
  return (
    <svg className={styles.loupeArt} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pjd-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--pjd-rim-light)" />
          <stop offset="1" stopColor="var(--pjd-rim-dark)" />
        </linearGradient>
        <radialGradient id="pjd-glass" cx="0.32" cy="0.26" r="0.9">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <path id="pjd-rim-arc" d="M 6.4,50 A 43.6,43.6 0 0 1 93.6,50" />
      </defs>
      <g transform="rotate(45 50 50)">
        <rect x="98" y="44.5" width="30" height="11" rx="5.5" fill="var(--pjd-handle)" />
        <rect x="98" y="44.5" width="5" height="11" fill="var(--pjd-accent)" />
      </g>
      <circle cx="50" cy="50" r="41.5" fill="var(--pjd-glass)" />
      <circle cx="50" cy="50" r="41.5" fill="url(#pjd-glass)" />
      <circle cx="50" cy="50" r="45.5" fill="none" stroke="url(#pjd-rim)" strokeWidth="9" />
      <circle cx="50" cy="50" r="41.2" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="0.8" />
      <text>
        <textPath href="#pjd-rim-arc" startOffset="50%" textAnchor="middle">
          WHAT THE CHAIN RECORDS
        </textPath>
      </text>
    </svg>
  );
}

/** The button for something in the visitor's wallet that can go into the transaction. */
export function offerLabel(offer: Coin) {
  return `${offer.label}, ${spoken(sats(offer.sat))}. Add it to the transaction.`;
}

export function OfferFace({ offer }: { offer: Coin }) {
  return (
    <>
      <b>
        <Spoken text={sats(offer.sat)} />
      </b>
      <span className={styles.who}>{offer.label}</span>
    </>
  );
}

export function offerClass(offer: Coin) {
  return clsx(styles.box, styles.item, ownerClass[offer.owner]);
}

/** Every scene drawn in full, for a reader without JavaScript. */
export function StaticScenes({ scenes }: { scenes: Scene[] }) {
  return (
    <div className={styles.static}>
      {scenes.map((scene) => {
        // A slot is somewhere the visitor could put something. Nothing can be moved here.
        const still = { ...scene, inputSlot: undefined, outputSlot: undefined };
        return (
          <div key={scene.step}>
            <h2>
              {scene.step}. <Spoken text={scene.title} />
            </h2>
            <div className={styles.pair}>
              <figure>
                <figcaption>What happened</figcaption>
                <Drawing scene={still} view="named" />
              </figure>
              <figure>
                <figcaption>What the chain records</figcaption>
                <div className={clsx(styles.record, "pj-squircle")}>
                  <Drawing scene={still} view="chain" />
                </div>
              </figure>
            </div>
            <p className={styles.reading}>
              <Reading runs={scene.reading} />
            </p>
          </div>
        );
      })}
      <p className={styles.caveat}>{CAVEAT}</p>
    </div>
  );
}

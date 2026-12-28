import type { MouseEvent } from "react";
import { DEMO_ID, OPEN_DEMO_EVENT } from "../SiteDemo";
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

export function Button({ children, variant }) {
  return (
    <button
      className={`text-xl text-white px-12 py-4 rounded-lg cursor-pointer transition-all w-80 ${
        variant === "primary"
          ? "pj-squircle bg-primary  hover:bg-pink-500 border-none"
          : "border-solid bg-secondary border-white hover:border-pink-200 hover:text-pink-200"
      } `}
    >
      {children}
    </button>
  );
}

/*
 * ADDING A NEW WALLET LOGO:
 * 1. Add logo image to /static/img/ (PNG or SVG)
 * 2. Crop image tightly - no excess padding
 * 3. For square/tall logos (aspect ratio < 2:1), add text prop for visual balance
 *    Example: text="Wallet Name"
 * 4. Wide horizontal logos (aspect ratio > 2:1) don't need text
 * 5. When Payjoin comes from an add-on rather than the product itself, add badge="Plugin"
 */
const WalletLogo = ({ href, src, alt, text = undefined, badge = undefined }) => (
  <a href={href} className="flex items-center gap-3 no-underline hover:no-underline">
    <img className={styles.logoImg} src={src} alt={alt} />
    {text && <span className={styles.logoText}>{text}</span>}
    {badge && <span className={styles.badge}>{badge}</span>}
  </a>
);

export default function HeaderContent() {
  return (
    <div className="sm:py-20 flex items-center justify-center flex-col gap-24 max-sm:m-20 overflow-hidden w-screen">
      <div className="flex flex-col gap-4 justify-center items-center">
        <img
          src="/svg/monad.svg"
          alt="Monad Logo"
          className="w-24 text-primary"
        />
        <h1 className="text-6xl">Payjoin</h1>
        <div className="flex flex-col items-center text-center">
          <h2 className="text-2xl mb-2">
            Make one transaction do the work of two.
          </h2>
          <p className="text-xl max-w-2xl px-4 mb-0">
            When sender and receiver cooperate on a transaction, the receiver can add its own coins and outgoing transfers. Both keep full records, and external observers can no longer assume every input is the sender's.
          </p>
        </div>
        <div className="flex gap-4 flex-col sm:flex-row mt-8">
          <a
            href={`#${DEMO_ID}`}
            onClick={openDemo}
            className="inline-flex items-center justify-center box-border text-xl text-white hover:text-white px-12 py-4 rounded-lg pj-squircle transition-all w-80 bg-primary hover:bg-pink-500 no-underline hover:no-underline"
          >
            Try a Payjoin
          </a>
          <a href="./docs/how-payjoin-saves">
            <Button variant="secondary">Learn More</Button>
          </a>
        </div>
      </div>
      <div className="bg-tertiary w-full box-border flex flex-wrap items-center justify-center gap-x-8 sm:gap-x-16 gap-y-8 px-8 py-12">
        <p className={`${styles.barLabel} w-full m-0`}>Wallets and services that enable Payjoin</p>
        <WalletLogo href="https://bluewallet.io" src="/img/bluewallet.svg" alt="bluewallet logo" />
        <WalletLogo
          href="https://github.com/ValeraFinebits/btcpayserver-payjoin-plugin"
          src="/img/btcpay.svg"
          alt="BTCPay Server Payjoin plugin"
          badge="Plugin"
        />
        <WalletLogo href="https://cakewallet.com" src="/img/cakewallet.svg" alt="Cake Wallet logo" />
        <a href="https://www.coconut.onl" className={`${styles.coconut} no-underline hover:no-underline`}>
          <img className={styles.coconutMark} src="/img/coconut.svg" alt="" aria-hidden="true" />
          Coconut
        </a>
        <WalletLogo href="https://wallet.bullbitcoin.com" src="/img/bullbitcoin.png" alt="BULL wallet logo" />
        <a href="https://am-i.exposed" className={`${styles.wordmark} no-underline hover:no-underline`}>
          am-i.<span className={styles.exposed}>exposed</span>
        </a>
        <WalletLogo href="https://sparrowwallet.com" src="/img/sparrow.png" alt="sparrow logo" text="Sparrow Wallet" />
      </div>
    </div>
  );
}
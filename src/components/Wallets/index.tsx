import styles from "./styles.module.css";

type Wallet = {
  href: string;
  src: string;
  alt: string;
  /** For a logo drawn taller than its lettering, so the names match in size. */
  tall?: boolean;
  text?: string;
  badge?: string;
};

/*
 * ADDING A NEW WALLET LOGO:
 * 1. Add logo image to /static/img/ (PNG or SVG)
 * 2. Crop image tightly - no excess padding
 * 3. For square/tall logos (aspect ratio < 2:1), add text for visual balance
 *    Example: text: "Wallet Name"
 * 4. Wide horizontal logos (aspect ratio > 2:1) don't need text
 * 5. When Payjoin comes from an add-on rather than the product itself, add badge: "Plugin"
 */
const wallets: Wallet[] = [
  { href: "https://bluewallet.io", src: "/img/bluewallet.svg", alt: "BlueWallet", tall: true },
  {
    href: "https://github.com/ValeraFinebits/btcpayserver-payjoin-plugin",
    src: "/img/btcpay.svg",
    alt: "BTCPay Server Payjoin plugin",
    tall: true,
    badge: "Plugin",
  },
  { href: "https://cakewallet.com", src: "/img/cakewallet.svg", alt: "Cake Wallet" },
  { href: "https://wallet.bullbitcoin.com", src: "/img/bullbitcoin.png", alt: "BULL wallet" },
];

function WalletLink({ href, src, alt, tall, text, badge }: Wallet) {
  return (
    <a href={href} className={styles.wallet}>
      <img className={tall ? styles.tall : undefined} src={src} alt={text ? "" : alt} />
      {text && <span className={styles.name}>{text}</span>}
      {badge && <span className={styles.badge}>{badge}</span>}
    </a>
  );
}

export default function Wallets() {
  return (
    <section className={`pj-grid ${styles.section}`} aria-labelledby="wallets-title">
      <h2 id="wallets-title" className={styles.label}>
        Wallets and services that enable Payjoin
      </h2>
      {/* Safari drops the list role from lists without markers. */}
      <ul role="list" className={styles.list}>
        {wallets.map((wallet) => (
          <li key={wallet.href}>
            <WalletLink {...wallet} />
          </li>
        ))}
        <li>
          {/* Coconut's logo is its mark beside heavy uppercase text on its own site (coconut.onl), so it is set here the same way. */}
          <a href="https://www.coconut.onl" className={styles.wallet}>
            <img className={styles.coconutMark} src="/img/coconut.svg" alt="" aria-hidden="true" />
            <span className={`${styles.name} ${styles.coconut}`}>Coconut</span>
          </a>
        </li>
        <li>
          {/* am-i.exposed's wordmark is styled text on its own site, so it is set here the same way. */}
          <a href="https://am-i.exposed" className={styles.wallet}>
            <span className={styles.name}>
              am-i.<span className={styles.exposed}>exposed</span>
            </span>
          </a>
        </li>
        <li>
          <WalletLink href="https://sparrowwallet.com" src="/img/sparrow.png" alt="Sparrow Wallet" text="Sparrow Wallet" />
        </li>
      </ul>
    </section>
  );
}

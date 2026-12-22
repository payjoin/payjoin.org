import styles from "./styles.module.css";

/*
 * Avatar sources:
 * - adamback: https://blockstream.com/about/ (Blockstream's portrait)
 * - francispouliot: https://btcprague.com/speakers/francis-pouliot/
 * - viksharma: https://x.com/vikrantnyc
 * - odell: https://avatars.githubusercontent.com/u/50266466
 * - alexgladstein: https://x.com/gladstein
 */

type Quote = { text: string; name: string; role: string; image: string };

/** The first is set large; the rest go in a row under it. */
const quotes: Quote[] = [
  {
    text: "Wallet side p2p PayJoin is the future IMO... Bitcoin needs more PayJoin and p2p capable PayJoin wallet interop.",
    name: "Adam Back",
    role: "CEO, Blockstream",
    image: "/img/avatars/adamback.jpg",
  },
  {
    text: "Payjoin is not a panacea. It does not magically anonymize your transactions, and does not erase your KYC. But used on a wide scale, it does contribute to mitigating the capabilities of spy attackers.",
    name: "Francis Pouliot",
    role: "CEO, Bull Bitcoin",
    image: "/img/avatars/francispouliot.jpg",
  },
  {
    text: "This makes Bitcoin privacy accessible to people who aren't developers or hardcore cypherpunks.",
    name: "Vik Sharma",
    role: "CEO, Cake Wallet",
    image: "/img/avatars/viksharma.jpg",
  },
  {
    text: "Payjoin usage improves the privacy of all bitcoiners by breaking the common input ownership heuristic - you can no longer assume all inputs belong to the sender.",
    name: "Matt Odell",
    role: "CoFounder, OpenSats",
    image: "/img/avatars/odell.jpg",
  },
  {
    text: "This tech makes it much more difficult for govts + corporations to deanonymize + spy on Bitcoin activity, as it flusters a key technique used by chain analysis companies.",
    name: "Alex Gladstein",
    role: "Chief Strategy Officer, Human Rights Foundation",
    image: "/img/avatars/alexgladstein.jpg",
  },
];

function Testimonial({ text, name, role, image, className }: Quote & { className: string }) {
  return (
    <figure className={className}>
      <blockquote>{text}</blockquote>
      <figcaption className={styles.person}>
        <img src={image} alt="" width="48" height="48" />
        <span>
          <b>{name}</b>
          <span className={styles.role}>{role}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export default function Testimonials() {
  const [first, ...rest] = quotes;
  return (
    <section className={`pj-grid ${styles.section}`} aria-labelledby="quotes-title">
      <h2 id="quotes-title" className={`pj-title ${styles.heading}`}>
        What people are saying
      </h2>
      <Testimonial {...first} className={styles.feature} />
      <div className={styles.rest}>
        {rest.map((quote) => (
          <Testimonial key={quote.name} {...quote} className={styles.quote} />
        ))}
      </div>
    </section>
  );
}

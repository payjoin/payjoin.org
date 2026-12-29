import styles from "./styles.module.css";

type FeatureItem = {
  audience: string;
  title: string;
  description: JSX.Element;
  link: string;
  linkText?: string;
};

const FeatureList: FeatureItem[] = [
  {
    audience: "For exchanges and custodians",
    title: "Fund withdrawals from incoming deposits",
    description: (
      <>
        When a customer deposits from a wallet that supports Payjoin, your pending withdrawals can go out in that
        same transaction. One transaction batches the work of a deposit and payouts.
      </>
    ),
    link: "/docs/how-payjoin-saves"
  },
  {
    audience: "For wallets",
    title: "Consolidate coins as you receive",
    description: (
      <>
        Payjoin lets users consolidate their coins automatically while they receive, with no server to run. They keep
        the send and receive flow they know, and get Payjoin whenever the other wallet supports it.
      </>
    ),
    link: "/integrate",
    linkText: "Get the prompt for your coding agent"
  },
  {
    audience: "For everyone",
    title: "What the whitepaper called unavoidable",
    description: (
      <>
        Section 10 of the <a href="https://bitcoin.org/bitcoin.pdf">whitepaper</a> calls some linking "unavoidable"
        when a transaction spends several inputs. Payjoin can spend the receiver's coins as inputs too, and so weakens
        that linking assumption for everyone.
      </>
    ),
    link: "/docs/why-payjoin/privacy"
  },
];

function Feature({ audience, title, description, link, linkText = "Learn More" }: FeatureItem) {
  return (
    <li className={styles.reason}>
      <p className={styles.audience}>{audience}</p>
      <h3 className={`pj-subtitle ${styles.title}`}>{title}</h3>
      <div className={styles.text}>
        <p>{description}</p>
        <a href={link} className="pj-more">
          {linkText}
        </a>
      </div>
    </li>
  );
}

export default function WhyPayjoin(): JSX.Element {
  return (
    <section id="whypayjoin" className={`pj-grid ${styles.section}`} aria-labelledby="why-title">
      <h2 id="why-title" className={`pj-title ${styles.heading}`}>
        Why Payjoin?
      </h2>
      {/* Safari drops the list role from lists without markers. */}
      <ol role="list" className={styles.list}>
        {FeatureList.map((props) => (
          <Feature key={props.title} {...props} />
        ))}
      </ol>
    </section>
  );
}

import Heading from "@theme/Heading";

type FeatureItem = {
  audience: string;
  title: string;
  description: JSX.Element;
  link: string;
};

const FeatureList: FeatureItem[] = [
  {
    audience: "For exchanges and custodians",
    title: "Fund withdrawals from incoming deposits",
    description: (
      <>
        When a depositor's wallet supports Payjoin, you can fund withdrawals in the same transaction that brings the
        deposit in. That saves a transaction, and the deposit never becomes a separate coin you pay to spend later.
      </>
    ),
    link: "/docs/how-payjoin-saves"
  },
  {
    audience: "For wallets",
    title: "Add Payjoin with one library",
    description: (
      <>
        Payjoin Dev Kit is an open-source library a wallet uses to send and receive Payjoin. The receiver hosts no
        public endpoint: a directory and relay carry the messages end-to-end encrypted, so neither side has to be
        online at once. If the other side doesn't support Payjoin, the transfer goes through as an ordinary
        transaction.
      </>
    ),
    link: "https://payjoindevkit.org"
  },
  {
    audience: "For everyone on the chain",
    title: "Break the link Satoshi called unavoidable",
    description: (
      <>
        Section 10 of the <a href="https://bitcoin.org/bitcoin.pdf">whitepaper</a> says multi-input transactions
        "necessarily reveal that their inputs were owned by the same owner." A payjoin doesn't: the receiver's coins
        sit beside the sender's, and each party keeps a full record of its own side.
      </>
    ),
    link: "/docs/why-payjoin/privacy"
  },
];

function Feature({ audience, title, description, link }: FeatureItem) {
  return (
    <div className="pj-squircle bg-secondary rounded-lg p-4 w-72 flex flex-col justify-between items-start">
      <div className="text-left text-xl">
        <p className="text-sm font-semibold text-primary mb-2">{audience}</p>
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
      <a href={link}>Learn More</a>
    </div>
  );
}

export default function WhyPayjoin(): JSX.Element {
  return (
    <div id="whypayjoin" className="bg-tertiary w-full">
      <section className="my-20 flex flex-col items-center gap-24">
        <h2 className="text-6xl">Why Payjoin?</h2>
        <div>
          <div className="flex flex-col md:flex-row gap-12 justify-between">
            {FeatureList.map((props, idx) => (
              <Feature key={idx} {...props} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

import Heading from "@theme/Heading";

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
    linkText: "Integrate with your AI"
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
    <div className="pj-squircle bg-secondary rounded-lg p-4 w-72 flex flex-col justify-between items-start">
      <div className="text-left text-xl">
        <p className="text-sm font-semibold text-primary mb-2">{audience}</p>
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
      <a href={link}>{linkText}</a>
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

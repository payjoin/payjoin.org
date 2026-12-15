import Heading from "@theme/Heading";
import { PatternField } from "../Patterns";

type FeatureItem = {
  title: string;
  Svg?: React.ComponentType<React.ComponentProps<"svg">>;
  description: JSX.Element;
  link: string;
};

const FeatureList: FeatureItem[] = [
  {
    title: "Break the common-input assumption",
    description: (
      <>
       Chain analysis assumes every input to a transaction belongs to the sender. Payjoin transactions break that assumption
      </>
    ),
    link: "/docs/why-payjoin/privacy"
  },
  {
    title: "Scale Bitcoin, lower fees",
    description: (
      <>
       Payjoin can settle many transactions at once, allowing higher throughput, time savings, and lower fees
      </>
    ),
    link: "/docs/why-payjoin/scaling"
  },
  {
    title: "Augment Lightning",
    description: (
      <>
        Payjoin lets a Lightning node open channels in the same transaction that funds it, saving a transaction and its fee
      </>
    ),
    link: "/docs/why-payjoin/lightning"
  },
];

function Feature({ title, description, link }: FeatureItem) {
  return (
    <div className="bg-secondary rounded-lg p-4 w-72 flex flex-col justify-between items-start">
      <div className="text-left text-xl">
        <Heading as="h3">{title}</Heading>
        <p>{description}</p>
      </div>
      <a href={link}>Learn More</a>
    </div>
  );
}

export default function WhyPayjoin(): JSX.Element {
  return (
    <div id="whypayjoin" className="bg-tertiary w-full relative flow-root">
      <PatternField kind="dazzle" />
      <section className="relative my-20 flex flex-col items-center gap-24">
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

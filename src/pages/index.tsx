import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import Batching from "../components/Batching";
import WhyPayjoin from "../components/HomepageFeatures";
import HeaderContent from "../components/HeaderContent";
import SiteDemo from "../components/SiteDemo";
import Testimonials from "../components/Testimonials";
import { LearnMore } from "../components/LearnMore";
import Wallets from "../components/Wallets";
import { usePatterns } from "../components/Patterns";
import styles from "./index.module.css";

export default function Home(): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  usePatterns();
  return (
    <Layout
      title={siteConfig.title}
      description="Make one transaction do the work of two. When sender and receiver cooperate on a transaction, the receiver can add its own coins and outgoing transfers."
    >
      <main className={styles.home}>
        <HeaderContent />
        <Batching />
        <Wallets />
        <WhyPayjoin />
        <Testimonials />
        <SiteDemo />
        <LearnMore />
      </main>
    </Layout>
  );
}

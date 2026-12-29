import { useEffect } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import Batching from "../components/Batching";
import WhyPayjoin from "../components/HomepageFeatures";
import HeaderContent from "../components/HeaderContent";
import { DEMO_PATH } from "../components/SiteDemo/path";
import Testimonials from "../components/Testimonials";
import { LearnMore } from "../components/LearnMore";
import Wallets from "../components/Wallets";
import { usePatterns } from "../components/Patterns";
import styles from "./index.module.css";

export default function Home(): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  usePatterns();
  useEffect(() => {
    // The demo used to be a section of this page. Links to it still arrive here.
    if (window.location.hash === "#try-a-payjoin") window.location.replace(DEMO_PATH);
  }, []);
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
        <LearnMore />
      </main>
    </Layout>
  );
}

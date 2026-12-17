import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import Steward from "../components/Steward";
import WhyPayjoin from "../components/HomepageFeatures";
import HeaderContent from "../components/HeaderContent";
import SiteDemo from "../components/SiteDemo";
import Testimonials from "../components/Testimonials";
import { LearnMore } from "../components/LearnMore";
import { PatternField, usePatterns } from "../components/Patterns";
import styles from "./index.module.css";

export default function Home(): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  usePatterns();
  return (
    <Layout
      title={siteConfig.title}
      description="Make one transaction do the work of two. When sender and receiver cooperate on a transaction, the receiver can add its own coins and outgoing transfers."
    >
      <main className={`text-center bg-secondary ${styles.home}`}>
        <div className="flex flex-col items-center max-sm:gap-20">
          <div className={styles.ground}>
            <PatternField kind="rosette" />
            <HeaderContent />
          </div>
          <WhyPayjoin />
          <Testimonials />
          <SiteDemo />
          <Steward />
          <LearnMore />
        </div>
     </main>
    </Layout>
  );
}

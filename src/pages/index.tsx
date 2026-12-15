import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Layout from "@theme/Layout";
import WhyPayjoin from "../components/HomepageFeatures";
import HeaderContent from "../components/HeaderContent";
import SiteDemo from "../components/SiteDemo";
import Testimonials from "../components/Testimonials";
import { LearnMore } from "../components/LearnMore";
import { PatternField, PauseButton, usePatterns } from "../components/Patterns";
import styles from "./index.module.css";

export default function Home(): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  usePatterns();
  return (
    <Layout
      title={siteConfig.title}
      description="Send as you receive. Reveal less."
    >
      <main className={`text-center bg-secondary ${styles.home}`}>
        <div className="flex flex-col items-center max-sm:gap-20">
          <div className={styles.ground}>
            <PatternField kind="rosette" />
            <HeaderContent />
            <PauseButton className={styles.pause} />
          </div>
          <WhyPayjoin />
          <Testimonials />
          <SiteDemo />
          <LearnMore />
          <div className={styles.bond}>
            <PatternField kind="bond" />
          </div>
        </div>
     </main>
    </Layout>
  );
}

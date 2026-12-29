import Layout from "@theme/Layout";
import SiteDemo from "../components/SiteDemo";
import styles from "./try-a-payjoin.module.css";

export default function TryAPayjoin() {
  return (
    <Layout
      title="Try a Payjoin"
      description="Add your own coin to a transaction someone is sending you, then see what the chain records."
    >
      <main className={styles.page}>
        <SiteDemo />
        <p className={styles.more}>
          <a href="/docs/why-payjoin/privacy" className="pj-more">
            Read how Payjoin protects privacy
          </a>
        </p>
      </main>
    </Layout>
  );
}

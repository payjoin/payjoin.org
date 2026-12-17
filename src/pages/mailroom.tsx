import Layout from "@theme/Layout";

export default function Mailroom(): JSX.Element {
  return (
    <Layout
      title="Payjoin Mailroom"
      description="The Payjoin mailroom operators list and the infrastructure partner brief"
    >
      <style>{`
        .mr-page {
          max-width: 820px;
          margin: 0 auto;
          padding: 0 2rem 4rem;
          line-height: 1.7;
        }
        .mr-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1.5rem 0;
          border-bottom: 2px solid #f75394;
          margin-bottom: 3rem;
        }
        .mr-header-left {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .mr-header-left img {
          width: 32px;
          height: 32px;
        }
        .mr-header-left span {
          font-size: 0.85rem;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: #fff;
        }
        .mr-header-right {
          font-size: 0.85rem;
          color: #888;
          font-style: italic;
        }
        .mr-hero {
          text-align: center;
          margin: 3rem 0 4rem;
        }
        .mr-hero h1 {
          font-size: 2.5rem;
          font-weight: 800;
          color: #fff;
          margin-bottom: 0.75rem;
        }
        .mr-hero p {
          font-size: 1.15rem;
          color: #999;
          max-width: 600px;
          margin: 0 auto;
        }
        .mr-section {
          margin-bottom: 2.5rem;
        }
        .mr-section h2 {
          font-size: 1.4rem;
          color: #f75394;
          margin-bottom: 1rem;
          padding-bottom: 0.5rem;
          border-bottom: 1px solid #2a2a2a;
        }
        .mr-section p,
        .mr-section li {
          color: #ccc;
          font-size: 0.95rem;
        }
        .mr-section ul {
          padding-left: 1.5rem;
        }
        .mr-section li {
          margin-bottom: 0.75rem;
        }
        .mr-section strong {
          color: #e0e0e0;
        }
        .mr-section code {
          background: rgba(247, 83, 148, 0.1);
          color: #f75394;
          padding: 0.15rem 0.4rem;
          border-radius: calc(3px * var(--pj-round));
          font-size: 0.88rem;
        }
        .mr-trust-box {
          background: rgba(247, 83, 148, 0.07);
          border-left: 4px solid #f75394;
          padding: 1.5rem 2rem;
          border-radius: 0 calc(8px * var(--pj-round)) calc(8px * var(--pj-round)) 0;
          margin-top: 1rem;
        }
        .mr-trust-box h2 {
          border: none !important;
          padding: 0 !important;
          margin-top: 0;
        }
        .mr-trust-box p {
          margin-bottom: 0.5rem;
        }
        .mr-trust-box p:last-child {
          margin-bottom: 0;
        }
        .mr-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          margin-top: 1rem;
          border-radius: calc(8px * var(--pj-round));
          overflow: hidden;
        }
        .mr-table th {
          background: rgba(247, 83, 148, 0.15);
          color: #f75394;
          text-align: left;
          padding: 0.75rem 1rem;
          font-size: 0.85rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .mr-table td {
          padding: 0.75rem 1rem;
          font-size: 0.93rem;
          color: #ccc;
          border-bottom: 1px solid #1a1a1a;
        }
        .mr-table tr:nth-child(odd) td {
          background: rgba(255, 255, 255, 0.03);
        }
        .mr-table tr:nth-child(even) td {
          background: rgba(255, 255, 255, 0.06);
        }
        .mr-table tr:last-child td {
          border-bottom: none;
        }
        .mr-ops-list {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 0.75rem;
          margin-top: 1rem;
        }
        .mr-ops-card {
          display: grid;
          grid-template-columns: 1fr auto;
          column-gap: 1rem;
          row-gap: 0.15rem;
          padding: 0.85rem 1rem;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid #2a2a2a;
          border-radius: calc(8px * var(--pj-round));
          font-size: 0.93rem;
        }
        .mr-ops-name {
          color: #e0e0e0;
          font-weight: 600;
        }
        .mr-ops-meta {
          text-align: right;
          color: #999;
          font-size: 0.85rem;
        }
        .mr-ops-card a {
          color: #ccc;
          word-break: break-all;
        }
        .mr-ops-note {
          font-size: 0.85rem !important;
          color: #999 !important;
          margin-top: 0.5rem;
        }
        .mr-faq-item {
          margin-bottom: 1.75rem;
        }
        .mr-faq-q {
          color: #e0e0e0 !important;
          font-weight: 600;
          margin-bottom: 0.25rem !important;
        }
        .mr-faq-a {
          color: #aaa !important;
        }
        .mr-cta {
          background: #f75394;
          color: #fff;
          padding: 2.5rem 2rem;
          border-radius: calc(8px * var(--pj-round));
          text-align: center;
          margin: 3rem 0;
        }
        .mr-cta h2 {
          color: #fff !important;
          border: none !important;
          font-size: 1.6rem;
          margin-bottom: 0.75rem;
          padding: 0 !important;
        }
        .mr-cta a {
          color: #fff;
          text-decoration: underline;
          font-weight: 600;
          font-size: 1.05rem;
        }
        .mr-cta p {
          color: rgba(255, 255, 255, 0.85) !important;
          margin-bottom: 0.5rem;
        }
        .mr-footer-brief {
          text-align: center;
          padding: 2rem 0;
          border-top: 1px solid #2a2a2a;
          color: #666;
          font-size: 0.85rem;
        }
        .mr-footer-brief a {
          color: #888;
        }
        @media (max-width: 640px) {
          .mr-header {
            flex-direction: column;
            gap: 0.5rem;
            text-align: center;
          }
          .mr-hero h1 {
            font-size: 1.8rem;
          }
        }
      `}</style>

      <div className="mr-page">
        <div className="mr-header">
          <div className="mr-header-left">
            <img src="/svg/monad.svg" alt="Payjoin" />
            <span>Payjoin Foundation</span>
          </div>
          <div className="mr-header-right">Infrastructure Partner Brief</div>
        </div>

        <div className="mr-hero">
          <h1>Run Payjoin Infrastructure</h1>
          <p>
            Deploy lightweight, zero-custody infrastructure that strengthens
            Bitcoin privacy for everyone
          </p>
        </div>

        <div className="mr-section">
          <h2>What Is Payjoin Mailroom?</h2>
          <p>
            <code>payjoin-mailroom</code> is a single, lightweight binary that
            bundles the two server-side roles required by Async Payjoin (<a href="https://github.com/bitcoin/bips/blob/master/bip-0077.md">BIP 77</a>):
          </p>
          <ul>
            <li>
              <strong>Payjoin Directory</strong>: a store-and-forward mailbox
              that holds small, ephemeral, end-to-end encrypted payloads so a
              sender and receiver can complete a payjoin asynchronously (they
              don't need to be online at the same time).
            </li>
            <li>
              <strong>OHTTP Relay</strong>: a simple HTTP proxy that separates
              client IP addresses from the directory, preventing the directory
              from correlating users with their network identity. No loopbacks
              between the relay and directory within the same instance.
            </li>
          </ul>
          <p>
            Together, these two components are the backbone that makes Async
            Payjoin work for every wallet.
          </p>
        </div>

        <div className="mr-section">
          <h2>Why Does This Matter?</h2>
          <p>
            Payjoin makes it possible to break Satoshi's original privacy
            concern: that all inputs to a transaction belong to one person.
          </p>
          <p>
            With Async Payjoin, receivers no longer need to run a server. But this convenience depends on directory and
            relay infrastructure existing. Today, only a small handful of
            operators run these services. A single point of failure is a single
            point of censorship.
          </p>
        </div>

        <div className="mr-section">
          <h2>Why Does It Matter Who Runs This?</h2>
          <p>
            Bitcoin privacy infrastructure works best when it's operated by
            entities that can sustain it long-term. We don't need a sprawling
            network of operators. Fewer directories
            means a larger anonymity set. The more users share a single
            directory, the harder traffic analysis becomes. But we do need{" "}
            <strong>a few more resilient operators</strong> for redundancy and
            resistance to censorship.
          </p>
        </div>

        <div className="mr-section">
          <div className="mr-trust-box">
            <h2>Trust Model: YOU SEE NOTHING</h2>
            <p>
              All Async Payjoin payloads are end-to-end encrypted with HPKE. The
              directory cannot read, forge, or correlate transaction contents.
              The OHTTP relay only sees encrypted blobs and never learns who is
              paying whom. No loopbacks between relay and directory roles.
            </p>
            <p>
              One scenario deserves naming plainly: if the relay and the
              directory collude, they can together correlate a client's IP
              address (visible to the relay) with a session identifier
              (visible to the directory) and the timing of message exchanges.
              They still cannot decrypt payloads, see counterparties,
              addresses, amounts, or the eventual transaction; payloads are
              padded to a fixed size so post and poll bodies are
              size-indistinguishable. The defense is operator separation:
              relay and directory are operated by different entities, curated
              by the Payjoin Foundation.
            </p>
            <p>
              The same separation applies to an operator's own wallet. If you
              ship a wallet that syncs through your own Electrum, Esplora or
              mempool backend, do not default it to your own directory. The
              backend already sees the user's IP address, and your directory
              would then see the same user's mailbox. That is the correlation
              the relay exists to prevent. Default your wallet to other
              operators' directories and let others default to yours.
            </p>
            <p>
              <strong>
                You never touch bitcoin. You never see transactions. Zero
                custody risk.
              </strong>
            </p>
            <p className="mr-ops-note">
              Async Payjoin (BIP 77) payloads are end-to-end encrypted. V1
              backwards-compatible requests (BIP 78) are plaintext, meaning the
              directory can see v1 sender IP addresses and transaction
              contents. V1 is off unless an operator enables it.
            </p>
          </div>
        </div>

        <div className="mr-section" id="metrics">
          <h2>Aggregate Metrics: Four Integers a Week</h2>
          <p>
            Listed operators report coarse aggregate metrics to the Payjoin
            Foundation. A mailroom built with the <code>telemetry</code>{" "}
            feature and configured with a <code>[telemetry]</code> section
            exports four counts a week, each covering the last completed
            Monday-to-Monday UTC week. The counts carry no IP addresses,
            mailbox IDs, endpoints or other attributes, only the service name
            and the domain the operator chooses. Logs are never exported.
          </p>
          <p>
            The exact list of metrics, the rules that keep them coarse, and the
            tests that enforce those rules are in the{" "}
            <a href="https://crates.io/crates/payjoin-mailroom#user-content-telemetry">
              Telemetry section of the payjoin-mailroom README
            </a>
            . That section is the only description we maintain.
          </p>
          <p>
            <strong>Why this does not harm privacy.</strong> Payjoin privacy
            depends on nobody being able to tie a user to a mailbox or a
            transaction. A weekly total across every user of a mailroom,
            exported after the week has closed, has no identifier, no
            timestamp finer than a week and no link to the chain. The
            Foundation publishes aggregate dashboards from these counts.
          </p>
        </div>

        <div className="mr-section" id="operators">
          <h2>Payjoin Mailroom Operators</h2>
          <p>
            In every session the relay and the directory must be run by
            different entities. The relay sees the client's IP address and no
            content. The directory sees encrypted mailboxes and no IP
            addresses. Neither can link a user to a transaction on its own. A
            wallet must pair a relay and a directory from different registrable
            domains, which is why each listed operator runs both roles under
            one domain.
          </p>
          <p>
            Wallets should use every listed operator, choosing a relay and a
            directory at random for each session. A wallet that ships with its
            own fixed subset is fingerprinted by that subset.
          </p>
          <div className="mr-ops-list">
            <div className="mr-ops-card">
              <span className="mr-ops-name">BOB Space</span>
              <span className="mr-ops-meta">Thailand</span>
              <a href="https://pj.bobspacebkk.com">pj.bobspacebkk.com</a>
            </div>
            <div className="mr-ops-card">
              <span className="mr-ops-name">Plan ₿ Foundation</span>
              <span className="mr-ops-meta">Switzerland</span>
              <a href="https://pj.pow.plan-b.foundation">pj.pow.plan-b.foundation</a>
            </div>
            <div className="mr-ops-card">
              <span className="mr-ops-name">Vinteum</span>
              <span className="mr-ops-meta">Brazil</span>
              <a href="https://payjoin.lab.vinteum.org">payjoin.lab.vinteum.org</a>
            </div>
          </div>
          <p className="mr-ops-note">
            Each mailroom serves both roles from the one URL. Its OHTTP key
            configuration is at /.well-known/ohttp-gateway under that URL.
          </p>
          <p>
            <strong>Listing criteria.</strong> An operator runs both roles,
            directory and relay, from one mailroom URL. It is run independently
            of every other listed operator, with no shared owners, staff or
            control, and its mailroom does not share infrastructure with
            another entry. It runs a release within the last two minor versions
            and gives the Payjoin Foundation a security contact that answers.
            Opening the listing request is consent to be listed. It reports
            coarse aggregate metrics to the Foundation: the four weekly counts
            described under{" "}
            <a href="#metrics">Aggregate Metrics</a> above, enabled with the
            telemetry feature and a <code>[telemetry]</code> section.
          </p>
          <p>
            <strong>Delisting.</strong> An entry is removed when it is
            unreachable for 30 days, runs a version with an unpatched security
            advisory, or there is evidence that it colludes with another entry.
          </p>
          <p>
            <strong>How to get listed.</strong> Read this brief, run a
            mailroom that meets the criteria, then{" "}
            <a href="https://github.com/payjoin/payjoin.org/issues/new?template=mailroom-operator.yml">
              open a listing request
            </a>
            . The form checks each criterion with you and shows how to open
            the pull request that adds your card, if you want to do it
            yourself. Send your security contact to hello@payjoin.org. It is
            not published. Objections and questions are handled in the open
            on the listing request. The Payjoin Foundation curates the list
            against the published criteria.
          </p>
        </div>

        <div className="mr-section">
          <h2>What You Need</h2>
          <table className="mr-table">
            <thead>
              <tr>
                <th>Requirement</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Server</strong>
                </td>
                <td>A $5/month VPS is sufficient. Minimal CPU and RAM.</td>
              </tr>
              <tr>
                <td>
                  <strong>Domain + TLS</strong>
                </td>
                <td>
                  A domain name with TLS. ACME is built in for automatic
                  certificate provisioning.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Storage</strong>
                </td>
                <td>
                  Very minimal. Only config details are persisted.
                  Payjoin payloads are ephemeral.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Deployment</strong>
                </td>
                <td>
                  Docker image, Nix flake, or build from source. Inline config
                  supported.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Metrics</strong>
                </td>
                <td>
                  Build with the telemetry feature and fill in the{" "}
                  <code>[telemetry]</code> section. Four integers a week leave
                  your server. Nothing else does. See{" "}
                  <a href="#metrics">Aggregate Metrics</a>.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Bitcoin Node</strong>
                </td>
                <td>
                  <strong>Not required.</strong> Pure relay infrastructure. No
                  chain access needed.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mr-section">
          <h2>FAQ</h2>

          <div className="mr-faq-item">
            <p className="mr-faq-q">
              Can the operator steal or censor bitcoin?
            </p>
            <p className="mr-faq-a">
              No. The service never holds keys, constructs transactions, or
              accesses a bitcoin node. Payloads are encrypted end-to-end.
              The worst an operator can do is go offline, in which case wallets
              automatically fall back to the typical (non-payjoin) transaction by using the address
              included in the Bitcoin URI. No funds are ever at risk.
            </p>
          </div>

          <div className="mr-faq-item">
            <p className="mr-faq-q">
              What is the service comparable to, architecturally?
            </p>
            <p className="mr-faq-a">
              Think of a CDN or encrypted email relay. You forward opaque,
              encrypted blobs between parties. You cannot inspect, modify, or
              correlate the contents. Even a fully compromised operator learns
              nothing useful.
            </p>
          </div>

          <div className="mr-faq-item">
            <p className="mr-faq-q">What about OFAC compliance?</p>
            <p className="mr-faq-a">
              payjoin-mailroom supports configurable IP address filtering for
              all requests regardless of protocol version. Async
              Payjoin sessions are encrypted end-to-end and opaque by design.
              For optional legacy v1 backwards-compatibility, where requests
              are plaintext, additional direct address screening is built in.
              Operators can enforce their own compliance policies without any
              changes to the protocol.
            </p>
          </div>

          <div className="mr-faq-item">
            <p className="mr-faq-q">What data does the operator see?</p>
            <p className="mr-faq-a">
              Encrypted blobs and their own server logs. The directory sees
              fixed-size encrypted mailboxes and no IP addresses. The relay
              sees IP addresses and no content. The operator never sees
              payload contents, Bitcoin addresses, or sender/receiver
              identity. The exception is V1 requests, which are plaintext. V1
              is off unless an operator enables it. What leaves the server is
              four weekly integers, described under{" "}
              <a href="#metrics">Aggregate Metrics</a>. This is less
              visibility than even Signal has running their own
              infrastructure, since Signal registers phone numbers and sees
              payload sizes. payjoin-mailroom does neither.
            </p>
          </div>

          <div className="mr-faq-item">
            <p className="mr-faq-q">Is there a revenue model?</p>
            <p className="mr-faq-a">
              Public-good infrastructure, and it is mutual. Your mailroom serves
              other wallets' users, and your own wallet's users rely on other
              operators' mailrooms. Running one is a reputation signal that your
              organization takes Bitcoin privacy seriously.
            </p>
          </div>

        </div>

        <div className="mr-cta">
          <h2>Get Started</h2>
          <p>
            <a href="https://github.com/payjoin/rust-payjoin/tree/master/payjoin-mailroom">
              github.com/payjoin/rust-payjoin/tree/master/payjoin-mailroom
            </a>
          </p>
          <p>
            <a href="/mailroom-brief.pdf">Download this brief as a PDF</a>
          </p>
          <p>
            Questions? Reach out at{" "}
            <a href="https://payjoin.org">payjoin.org</a> or open a Discussion
            on{" "}
            <a href="https://github.com/payjoin/rust-payjoin/discussions">
              GitHub
            </a>
            .
          </p>
        </div>

        <div className="mr-footer-brief">
          <a href="https://payjoin.org">payjoin.org</a>
          {" · "}
          <a href="https://github.com/payjoin/rust-payjoin">
            github.com/payjoin/rust-payjoin
          </a>
          {" · "}
          <a href="https://github.com/bitcoin/bips/blob/master/bip-0077.md">
            BIP 77
          </a>
        </div>
      </div>
    </Layout>
  );
}

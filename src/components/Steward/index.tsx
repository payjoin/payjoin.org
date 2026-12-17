export default function Steward() {
  return (
    <div className="w-full flex justify-center">
      <section className="flex flex-col gap-8 my-20 w-4/5 max-w-3xl">
        <h2 className="text-5xl max-md:text-4xl">An open protocol with a nonprofit steward</h2>
        <p className="text-xl m-0">
          Payjoin is specified in <a href="https://github.com/bitcoin/bips/blob/master/bip-0077.md">BIP 77</a> and{" "}
          <a href="https://github.com/bitcoin/bips/blob/master/bip-0078.mediawiki">BIP 78</a>, and any wallet or
          service can implement it without asking permission.
        </p>
        <p className="text-xl m-0">
          <a href="/foundation">Payjoin Foundation</a>, a 501c3 nonprofit, maintains the open-source Payjoin Dev Kit
          and helps wallets and services adopt it with documentation and integration guidance. Grants and donations fund the work.{" "}
          <a href="/supporters">See who supports it</a>.
        </p>
      </section>
    </div>
  );
}

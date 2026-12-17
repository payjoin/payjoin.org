/*
 * Avatar sources:
 * - adamback: https://blockstream.com/about/ (Blockstream's portrait)
 * - francispouliot: https://btcprague.com/speakers/francis-pouliot/
 * - viksharma: https://x.com/vikrantnyc
 * - odell: https://avatars.githubusercontent.com/u/50266466
 * - alexgladstein: https://x.com/gladstein
 */

const Testimonial = ({ text, name, role, image }) => (
  <figure className="md:last:odd:col-span-2 md:last:odd:justify-self-center md:last:odd:w-[calc(50%-0.75rem)] flex flex-col items-start justify-between gap-4 bg-tertiary rounded-lg p-6 shadow-lg m-0">
    <blockquote className="border-l-secondary text-left italic text-sm">{text}</blockquote>
    <figcaption className="flex items-center gap-4 text-left">
      <img src={image} alt="" className="w-12 h-12 rounded-full shrink-0" />
      <span>
        <span className="block font-bold">{name}</span>
        <span className="block text-sm opacity-80">{role}</span>
      </span>
    </figcaption>
  </figure>
);

export default function Testimonials() {
  return (
    <section className="flex flex-col items-center justify-center gap-12 py-20 w-full">
      <h2 className="text-4xl">What people are saying</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl w-full box-border px-4">
        <Testimonial
          text="Wallet side p2p PayJoin is the future IMO... Bitcoin needs more PayJoin and p2p capable PayJoin wallet interop."
          name="Adam Back"
          role="CEO, Blockstream"
          image="/img/avatars/adamback.jpg"
        />
        <Testimonial
          text="Payjoin is not a panacea. It does not magically anonymize your transactions, and does not erase your KYC. But used on a wide scale, it does contribute to mitigating the capabilities of spy attackers."
          name="Francis Pouliot"
          role="CEO, Bull Bitcoin"
          image="/img/avatars/francispouliot.jpg"
        />
        <Testimonial
          text="This makes Bitcoin privacy accessible to people who aren't developers or hardcore cypherpunks."
          name="Vik Sharma"
          role="CEO, Cake Wallet"
          image="/img/avatars/viksharma.jpg"
        />
        <Testimonial
          text="Payjoin usage improves the privacy of all bitcoiners by breaking the common input ownership heuristic - you can no longer assume all inputs belong to the sender."
          name="Matt Odell"
          role="CoFounder, OpenSats"
          image="/img/avatars/odell.jpg"
        />
        <Testimonial
          text="This tech makes it much more difficult for govts + corporations to deanonymize + spy on Bitcoin activity, as it flusters a key technique used by chain analysis companies."
          name="Alex Gladstein"
          role="Chief Strategy Officer, Human Rights Foundation"
          image="/img/avatars/alexgladstein.jpg"
        />
      </div>
    </section>
  );
}

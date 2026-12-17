import data from "./states.json";

export type Owner = "sender" | "receiver" | "payee";

export type Coin = {
  /** Stable across scenes, so a box keeps its identity while its amount changes. */
  id: string;
  sat: number;
  owner: Owner;
  label: string;
  /** The box that shows the amount the reading underlines. */
  marked?: boolean;
};

/** A run of the reading: plain text, or the transferred amount, which is underlined. */
export type Run = string | { amount: string; inTransaction: boolean };

export type Scene = {
  step: number;
  /** Heading for the drawing when the scenes are listed without JavaScript. */
  title: string;
  /** What just happened, then what the visitor can do next. */
  said: string;
  todo?: string;
  inputs: Coin[];
  outputs: Coin[];
  feeSat: number;
  /** Displayed amounts by coin id, plus `fee`. */
  amounts: Record<string, number>;
  inputSlot?: string;
  outputSlot?: string;
  /** The answer to "One owner?" for someone who knows who owns what. */
  verdict: string;
  /** What the visitor can add to the transaction from this scene. */
  offer?: Coin;
  reading: Run[];
  aside?: string;
};

export const CAVEAT =
  "These illustrations show one assumed reading, not a universal chain-analysis algorithm.";

export const number = (sat: number) => sat.toLocaleString("en-US");
/** An amount in base units, written as BIP 177 does: ₿100,000 is 100,000 sats, not 100,000 BTC. */
export const sats = (sat: number) => `₿${number(sat)}`;
/** Any amount `sats` wrote, so text that contains one can be given its spoken form. */
export const AMOUNT = /(₿\d+(?:,\d{3})*)/;
/** An amount `sats` wrote, as a screen reader should say it. Read aloud, ₿100,000 sounds like 100,000 BTC. */
export const spoken = (amount: string) => `${amount.slice(1)} sats`;

type Drawn = { valueSat: number; party: string };

const [alone, joined, forwarded] = data.states;
const transferred = data.amountSat;
const owed = data.payeeAmountSat;

function inputs(drawn: Drawn[]): Coin[] {
  return drawn.map((coin, index) =>
    coin.party === "receiver"
      ? { id: "coin", sat: coin.valueSat, owner: "receiver", label: "Your coin" }
      : { id: `in${index}`, sat: coin.valueSat, owner: "sender", label: "Sender's coin" },
  );
}

function outputs(drawn: Drawn[], toYou: string, marked = false): Coin[] {
  return drawn.map((coin) => {
    if (coin.party === "receiver")
      return { id: "you", sat: coin.valueSat, owner: "receiver", label: toYou, marked };
    if (coin.party === "payee")
      return { id: "payee", sat: coin.valueSat, owner: "payee", label: "To your supplier" };
    return { id: "change", sat: coin.valueSat, owner: "sender", label: "Sender's change" };
  });
}

function amounts(coins: Coin[], feeSat: number): Record<string, number> {
  return { ...Object.fromEntries(coins.map((coin) => [coin.id, coin.sat])), fee: feeSat };
}

function scene(parts: Omit<Scene, "amounts">): Scene {
  return { ...parts, amounts: amounts([...parts.inputs, ...parts.outputs], parts.feeSat) };
}

const yourCoin = inputs(joined.inputs).find((coin) => coin.owner === "receiver")!;
const yourOutput = (drawn: Drawn[]) => drawn.find((coin) => coin.party === "receiver")!.valueSat;
// The supplier's output costs the transaction this much more, and it comes out of your output.
const supplierFee = forwarded.feeSat - joined.feeSat;
const sent = (inTransaction: boolean): Run => ({ amount: sats(transferred), inTransaction });

export const scenes: Scene[] = [
  scene({
    step: 1,
    title: `Someone sends you ${sats(transferred)}. Their wallet builds the transaction alone.`,
    said: `Someone is sending you ${sats(transferred)}.`,
    todo: "Drag your coin into their transaction.",
    inputs: inputs(alone.inputs),
    outputs: outputs(alone.outputs, "To you", true),
    feeSat: alone.feeSat,
    inputSlot: "Your coin goes here",
    verdict: "Yes, the sender.",
    offer: yourCoin,
    reading: [
      "Read the usual way, one wallet spent both coins, sent ",
      sent(true),
      " and kept the rest. Here that is right.",
    ],
  }),
  scene({
    step: 2,
    title: "You add a coin of your own.",
    said: "Your coin is in.",
    todo: "You also owe a supplier. Drag that in too.",
    inputs: inputs(joined.inputs),
    outputs: outputs(joined.outputs, `To you: ${number(transferred)} + your ${number(yourCoin.sat)}`),
    feeSat: joined.feeSat,
    outputSlot: "Your supplier goes here",
    verdict: "No. The sender and you.",
    offer: { id: "payee", sat: owed, owner: "payee", label: "You owe your supplier" },
    reading: [
      "Read the usual way, one wallet spent all three coins. Two did. ",
      sent(false),
      " changed hands; that amount is not in the transaction.",
    ],
    aside: "The sender does nothing new. Their wallet checks what you added before it signs.",
  }),
  scene({
    step: 3,
    title: "You send to your supplier in the same transaction.",
    said: "You sent while you received.",
    inputs: inputs(forwarded.inputs),
    outputs: outputs(
      forwarded.outputs,
      `To you: ${number(yourOutput(joined.outputs))} − ${number(owed)} − ${number(supplierFee)} fee`,
    ),
    feeSat: forwarded.feeSat,
    verdict: "No. The sender and you.",
    reading: [
      "Read the usual way, one wallet sent two amounts and kept the third. The sender sent you ",
      sent(false),
      ` and you sent your supplier ${sats(owed)}, in one transaction instead of two.`,
    ],
    aside: "The sender does nothing new. Their wallet checks what you added before it signs.",
  }),
];

export type Transaction = {
  /** What it carries, for the arrows on its box. */
  deposits: number;
  withdrawals: number;
  inputs: number;
  outputs: number;
};

export type Approach = { name: string; transactions: Transaction[] };

/**
 * Size in vB of a transaction that spends and creates native SegWit, single-signature coins
 * (P2WPKH), rounded up as each transaction is: 42 weight units of overhead, 272 per input with a
 * 72-byte signature and 124 per output (BIP 141).
 */
export const size = ({ inputs, outputs }: Transaction) => Math.ceil((42 + 272 * inputs + 124 * outputs) / 4);

export const total = ({ transactions }: Approach) => transactions.reduce((sum, each) => sum + size(each), 0);

const withdrawal = (inputs: number): Transaction => ({ deposits: 0, withdrawals: 1, inputs, outputs: 2 });
/** The depositor spends one coin and takes change. */
const deposit: Transaction = { deposits: 1, withdrawals: 0, inputs: 1, outputs: 2 };

/**
 * One deposit comes in and three withdrawals go out, paid from the deposit and one coin on hand.
 * Every approach leaves the receiver with a single coin.
 */
export const separate: Approach = {
  name: "Send separately",
  // The second withdrawal spends the change of the first and the coin on hand.
  transactions: [deposit, withdrawal(1), withdrawal(2), withdrawal(1)],
};
export const batched: Approach = {
  name: "Batch withdrawals",
  // Three destinations and change.
  transactions: [deposit, { deposits: 0, withdrawals: 3, inputs: 2, outputs: 4 }],
};
export const payjoin: Approach = {
  name: "Use Payjoin",
  // The depositor's coin and the receiver's; three destinations and change for each side.
  transactions: [{ deposits: 1, withdrawals: 3, inputs: 2, outputs: 5 }],
};

/** What Payjoin saves over batching, in vB and as a whole percentage. */
export const saved = total(batched) - total(payjoin);
export const savedPercent = Math.round((100 * saved) / total(batched));

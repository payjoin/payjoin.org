import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { batched, payjoin, saved, savedPercent, separate, size, total } from "../src/components/Batching/story.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const count = (approach, what) => approach.transactions.reduce((sum, each) => sum + each[what], 0);

test("every approach carries the same transfers: one deposit and three withdrawals", () => {
  for (const approach of [separate, batched, payjoin]) {
    assert.equal(count(approach, "deposits"), 1, approach.name);
    assert.equal(count(approach, "withdrawals"), 3, approach.name);
  }
});

test("the sizes drawn are the calculated ones", () => {
  assert.deepEqual(separate.transactions.map(size), [141, 141, 209, 141]);
  assert.deepEqual(batched.transactions.map(size), [141, 271]);
  assert.deepEqual(payjoin.transactions.map(size), [302]);
  assert.deepEqual([separate, batched, payjoin].map(total), [632, 412, 302]);
  assert.equal(saved, 110);
  assert.equal(savedPercent, 27);
});

test("the caption's figures are the ones the sizes are calculated with", () => {
  const caption = read("src/components/Batching/index.tsx").match(/<figcaption>([\s\S]*?)<\/figcaption>/)[1];
  const [overhead, input, output] = caption.split("coins:")[1].match(/\d+(?:\.\d+)?/g).map(Number);
  for (const { transactions } of [separate, batched, payjoin]) {
    for (const each of transactions) {
      assert.equal(size(each), Math.ceil(overhead + input * each.inputs + output * each.outputs));
    }
  }
});

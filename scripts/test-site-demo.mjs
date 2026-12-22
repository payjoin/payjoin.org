import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Drawing, StaticScenes } from "../src/components/SiteDemo/Drawing.tsx";
import { CAVEAT, scenes } from "../src/components/SiteDemo/story.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const fixture = JSON.parse(read("src/components/SiteDemo/fixture.json"));
const states = JSON.parse(read("src/components/SiteDemo/states.json"));
const sum = (coins) => coins.reduce((total, coin) => total + coin.sat, 0);
const count = (text, pattern) => (text.match(pattern) || []).length;

test("the demo has its own page, and old links to it on the homepage go there", () => {
  assert.match(read("src/pages/try-a-payjoin.tsx"), /<SiteDemo \/>/);
  assert.match(read("src/components/SiteDemo/path.ts"), /DEMO_PATH = "\/try-a-payjoin"/);
  const homepage = read("src/pages/index.tsx");
  assert.doesNotMatch(homepage, /<SiteDemo/);
  assert.match(homepage, /hash === "#try-a-payjoin"\) window\.location\.replace\(DEMO_PATH\)/);
});

test("the drawn states are the fixture's signed transactions", () => {
  const signed = [fixture.original, fixture.payjoin, fixture.forwarding].map((each) => each.transaction);
  assert.equal(states.states.length, 3);
  states.states.forEach((state, index) => {
    const transaction = signed[index];
    assert.equal(state.txid, transaction.txid);
    assert.equal(state.feeSat, transaction.feeSat);
    for (const side of ["inputs", "outputs"]) {
      assert.deepEqual(
        state[side],
        transaction[side].map((coin) => ({ valueSat: coin.valueSat, party: coin.party })),
      );
    }
  });
  assert.equal(new Set(signed.map((transaction) => transaction.txid)).size, 3);
});

test("every scene balances: inputs are outputs plus the fee", () => {
  for (const scene of scenes) {
    assert.equal(sum(scene.inputs), sum(scene.outputs) + scene.feeSat, `scene ${scene.step}`);
  }
});

test("the labels' arithmetic is the transactions'", () => {
  const [alone, joined, forwarded] = scenes;
  const you = (scene) => scene.outputs.find((coin) => coin.id === "you");
  const numbers = (label) => label.match(/[\d,]+/g).map((text) => Number(text.replaceAll(",", "")));

  assert.equal(you(alone).sat, states.amountSat);
  const [received, own] = numbers(you(joined).label);
  assert.equal(received, states.amountSat);
  assert.equal(received + own, you(joined).sat);
  const [before, paid, fee] = numbers(you(forwarded).label);
  assert.equal(before, you(joined).sat);
  assert.equal(before - paid - fee, you(forwarded).sat);
  assert.equal(fee, forwarded.feeSat - joined.feeSat);
});

test("the amount that changed hands is in the first transaction only", () => {
  const shows = (scene) => scene.outputs.some((coin) => coin.sat === states.amountSat);
  assert.deepEqual(scenes.map(shows), [true, false, false]);
  // The reading's underline is solid exactly while a box shows the amount.
  assert.deepEqual(
    scenes.map((scene) => scene.reading.find((run) => typeof run !== "string").inTransaction),
    [true, false, false],
  );
});

test("what the visitor adds is what the next scene gains", () => {
  scenes.slice(0, -1).forEach((scene, index) => {
    const next = scenes[index + 1];
    const had = new Set([...scene.inputs, ...scene.outputs].map((coin) => coin.id));
    const gained = [...next.inputs, ...next.outputs].filter((coin) => !had.has(coin.id));
    assert.deepEqual(gained.map((coin) => [coin.id, coin.sat]), [[scene.offer.id, scene.offer.sat]]);
  });
  assert.equal(scenes.at(-1).offer, undefined);
});

test("the chain's view keeps the amounts and drops the owners", () => {
  for (const scene of scenes) {
    const named = renderToStaticMarkup(React.createElement(Drawing, { scene, view: "named" }));
    const chain = renderToStaticMarkup(React.createElement(Drawing, { scene, view: "chain" }));
    const amounts = (markup) => markup.match(/<b>.*?<\/b>/g);
    assert.equal(amounts(named).length, scene.inputs.length + scene.outputs.length);
    assert.deepEqual(amounts(chain), amounts(named));
    assert.doesNotMatch(chain, /class="[^"]*\b(sender|you|payee)\b/);
    // One bracket around every input, whoever owns them.
    assert.equal(count(chain, /class="group/g), 1);
    assert.equal(count(named, /class="group/g), new Set(scene.inputs.map((coin) => coin.owner)).size);
  }
});

test("amounts are written as BIP 177 base units and spoken as sats", () => {
  const markup = renderToStaticMarkup(React.createElement(StaticScenes, { scenes }));
  const pairs = [
    ...markup.matchAll(/<span aria-hidden="true">₿(\d+(?:,\d{3})*)<\/span><span class="unseen">(\d+(?:,\d{3})*) sats<\/span>/g),
  ];
  assert.ok(pairs.length > 20);
  for (const [, shown, said] of pairs) assert.equal(said, shown);
  // A screen reader never meets the symbol, and nothing on screen says "sat".
  assert.equal(count(markup, /₿/g), pairs.length);
  assert.doesNotMatch(markup.replace(/<span class="unseen">[^<]*<\/span>/g, ""), /\bsats?\b/);
});

test("without JavaScript every scene is drawn both ways, with nothing to operate", () => {
  const markup = renderToStaticMarkup(React.createElement(StaticScenes, { scenes }));
  assert.equal(count(markup, /<h2>/g), 3);
  assert.equal(count(markup, /<figcaption>What happened<\/figcaption>/g), 3);
  assert.equal(count(markup, /<figcaption>What the chain records<\/figcaption>/g), 3);
  assert.doesNotMatch(markup, /<button|data-slot/);
  assert.ok(markup.includes(CAVEAT));
});

test("only the lazy chunk carries the code that moves things, and nothing carries the PSBTs", () => {
  const boundary = read("src/components/SiteDemo/index.tsx");
  assert.match(boundary, /lazy\(\(\) => import\([^)]*"\.\/LiveDemo"\)\)/);
  for (const eager of ["index.tsx", "Drawing.tsx", "story.ts"]) {
    const source = read(`src/components/SiteDemo/${eager}`);
    assert.doesNotMatch(source, /from "\.\/(LiveDemo|Loupe)"/, eager);
  }
  for (const file of ["index.tsx", "Drawing.tsx", "story.ts", "LiveDemo.tsx", "Loupe.tsx"]) {
    assert.doesNotMatch(read(`src/components/SiteDemo/${file}`), /fixture\.json/, file);
  }
});

test("the demo's colours do not depend on the theme the site sets by script", () => {
  const css = read("src/components/SiteDemo/styles.module.css");
  const tokens = css.match(/--pjd-[\w-]+:[^;]+;/g);
  assert.ok(tokens.length > 10);
  for (const token of tokens) assert.doesNotMatch(token, /--ifm-color|--ifm-background/, token);
});

test("the hero's first action is a link to the demo that works without JavaScript", () => {
  const hero = read("src/components/HeaderContent/index.tsx");
  const link = hero.match(/<a\s+href={DEMO_PATH}[^>]*>\s*Try a Payjoin\s*<\/a>/);
  assert.ok(link, "Try a Payjoin is not a link to the demo");
  assert.match(link[0], /pj-btn/);
  assert.match(hero, /<a href="\/integrate"[^>]*>\s*Integrate with your AI\s*<\/a>/);
  assert.ok(hero.indexOf("Try a Payjoin") < hero.indexOf("Integrate with your AI"));
});

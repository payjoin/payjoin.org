// Compares what the homepage loads before the visitor scrolls, between a base build and this
// one, and measures the demo's lazy chunk. Both builds must first be loaded once by
// site-demo-browser-check.mjs, which records the requests each page made:
//
//   SITE_DEMO_BUILD_DIR=build-base SITE_DEMO_INITIAL_ONLY=1 npm run check:site-demo-browser
//   npm run check:site-demo-browser
//   npm run check:site-demo-budget
//
// Sizes are of our own JavaScript and CSS. The Figma iframe the demo replaced loaded from
// another origin and is not counted on either side.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const baseDir = resolve(process.env.SITE_DEMO_BASE_BUILD_DIR || join(root, "build-base"));
const buildDir = resolve(process.env.SITE_DEMO_BUILD_DIR || join(root, "build"));
/**
 * Gzipped bytes the first load may grow by. The page carries the first scene, the three scenes
 * drawn for readers without JavaScript and the demo's styles; what makes it move stays in the
 * lazy chunk. About 1 kB of the allowance is webpack renumbering modules in the shared bundle.
 */
const EAGER_GZIP_BUDGET = 8_000;
const LAZY_GZIP_BUDGET = 12_000;

const size = (file) => {
  const body = readFileSync(file);
  return { raw: body.length, gzip: gzipSync(body).length };
};
const add = (a, b) => ({ raw: a.raw + b.raw, gzip: a.gzip + b.gzip });

function firstLoad(dir) {
  const report = JSON.parse(readFileSync(join(dir, "site-demo-check", "report.json"), "utf8"));
  const totals = {};
  for (const [width, { initialRequests }] of Object.entries(report.widths)) {
    const paths = [...new Set(initialRequests.map((request) => new URL(request.url).pathname))];
    const assets = paths.filter((path) => /\.(js|css)$/.test(path));
    totals[width] = assets.map((path) => size(join(dir, path))).reduce(add, { raw: 0, gzip: 0 });
    totals[width].html = size(join(dir, "index.html"));
  }
  return totals;
}

const base = firstLoad(baseDir);
const feature = firstLoad(buildDir);
const result = { budgets: { eagerGzip: EAGER_GZIP_BUDGET, lazyGzip: LAZY_GZIP_BUDGET }, firstLoad: {} };
for (const width of Object.keys(feature)) {
  const delta = {
    scriptAndStyleGzip: feature[width].gzip - base[width].gzip,
    scriptAndStyleRaw: feature[width].raw - base[width].raw,
    htmlGzip: feature[width].html.gzip - base[width].html.gzip,
  };
  result.firstLoad[width] = { base: base[width], feature: feature[width], delta };
  assert.ok(
    delta.scriptAndStyleGzip <= EAGER_GZIP_BUDGET,
    `first load grew by ${delta.scriptAndStyleGzip} gzipped bytes at ${width}px (budget ${EAGER_GZIP_BUDGET})`,
  );
}

const chunks = readdirSync(join(buildDir, "assets", "js")).filter((name) => name.startsWith("site-demo."));
assert.equal(chunks.length, 1, "expected exactly one lazy site-demo chunk");
result.lazyChunk = { file: chunks[0], ...size(join(buildDir, "assets", "js", chunks[0])) };
assert.ok(result.lazyChunk.gzip <= LAZY_GZIP_BUDGET, `lazy chunk is ${result.lazyChunk.gzip} gzipped bytes`);

console.log(JSON.stringify(result, null, 2));

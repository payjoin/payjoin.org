// Renders the homepage's pattern fields in their still state and writes them to
// static/img/patterns/, where the page shows them before the moving canvas loads, without
// JavaScript and under reduced motion. Run it after changing the shader or palette in
// src/components/Patterns/engine.ts, then build again:
//
//   npm run build && node scripts/render-pattern-stills.mjs && npm run build
//
// Needs a Chromium that can run WebGL2 in software (CHROMIUM, default "chromium"). The build is
// served to the browser by request interception, so nothing listens on a port.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const buildDir = resolve(process.env.SITE_DEMO_BUILD_DIR || join(root, "build"));
const outDir = join(root, "static", "img", "patterns");
const origin = "http://payjoin.test";
assert.ok(existsSync(join(buildDir, "index.html")), `${buildDir} has no index.html; run npm run build`);

const chromium = spawn(
  process.env.CHROMIUM || "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-background-networking",
    "--no-first-run",
    "--remote-debugging-pipe",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
);

const pending = new Map();
const listeners = [];
let nextId = 1;
let buffered = "";
chromium.stdio[4].on("data", (chunk) => {
  buffered += chunk.toString();
  let end;
  while ((end = buffered.indexOf("\0")) !== -1) {
    const message = JSON.parse(buffered.slice(0, end));
    buffered = buffered.slice(end + 1);
    if (message.id) {
      const waiter = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    } else listeners.forEach((listener) => listener(message));
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((done, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: done, reject });
    chromium.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });

const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
const cdp = (method, params) => send(method, params, sessionId);
listeners.push(async ({ method, params, sessionId: from }) => {
  if (method !== "Fetch.requestPaused" || from !== sessionId) return;
  const url = new URL(params.request.url);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = resolve(buildDir, normalize(pathname).replace(/^[/\\]+/, ""));
  if (url.origin !== origin || !file.startsWith(buildDir + "/") || !existsSync(file)) {
    await cdp("Fetch.fulfillRequest", { requestId: params.requestId, responseCode: 404, body: "" });
    return;
  }
  await cdp("Fetch.fulfillRequest", {
    requestId: params.requestId,
    responseCode: 200,
    responseHeaders: [{ name: "Content-Type", value: mime[extname(file)] || "application/octet-stream" }],
    body: (await readFile(file)).toString("base64"),
  });
});
try {
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await cdp("Page.navigate", { url: `${origin}/?patterns=stills` });

  let stills;
  for (let tries = 0; tries < 300 && !stills; tries++) {
    await new Promise((done) => setTimeout(done, 100));
    const { result } = await cdp("Runtime.evaluate", { expression: "window.__patternStills", returnByValue: true });
    stills = result.value;
  }
  assert.ok(stills, "the page did not render the stills; does this Chromium have WebGL2?");
  await mkdir(outDir, { recursive: true });
  for (const [kind, url] of Object.entries(stills)) {
    assert.ok(url.startsWith("data:image/webp;base64,"), `${kind} did not encode as WebP`);
    const body = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
    await writeFile(join(outDir, `${kind}.webp`), body);
    console.log(`${kind}.webp ${body.length} bytes`);
  }
} finally {
  chromium.kill();
}

// Drives the built homepage demo in headless Chromium: every scene at a phone and a desktop
// width, the loupe by mouse, touch and keyboard, reduced motion, and the page without JavaScript.
// The build is served to the browser by request interception, so nothing listens on a port.
//
//   npm run build && npm run check:site-demo-browser
//
// SITE_DEMO_BUILD_DIR       build to check (default ./build)
// SITE_DEMO_SCREENSHOT_DIR  where screenshots and report.json go (default <build>/site-demo-check)
// SITE_DEMO_INITIAL_ONLY=1  only load the page and record what it requested (for the size check)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const buildDir = resolve(process.env.SITE_DEMO_BUILD_DIR || join(root, "build"));
const shotDir = resolve(process.env.SITE_DEMO_SCREENSHOT_DIR || join(buildDir, "site-demo-check"));
const initialOnly = process.env.SITE_DEMO_INITIAL_ONLY === "1";
const origin = "http://payjoin.test";
const widths = [320, 375, 390, 430, 1280];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

assert.ok(existsSync(join(buildDir, "index.html")), `${buildDir} has no index.html; run npm run build`);
await mkdir(shotDir, { recursive: true });
const profileDir = join(shotDir, ".chromium-profile");
await rm(profileDir, { recursive: true, force: true });
const chromium = spawn(
  process.env.CHROMIUM || "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--disable-component-update",
    "--no-first-run",
    "--hide-scrollbars",
    "--remote-debugging-pipe",
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
);

const pending = new Map();
const listeners = new Map();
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
      if (message.error) waiter?.reject(new Error(`${waiter.method}: ${JSON.stringify(message.error)}`));
      else waiter?.resolve(message.result);
    } else {
      for (const listener of listeners.get(message.method) || []) listener(message);
    }
  }
});

function send(method, params = {}, sessionId) {
  const id = nextId++;
  return new Promise((resolveSend, reject) => {
    pending.set(id, { resolve: resolveSend, reject, method });
    chromium.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

const on = (method, listener) => listeners.set(method, [...(listeners.get(method) || []), listener]);

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

async function openPage(width, { reducedMotion = false, script = true, touch = false } = {}) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params = {}) => send(method, params, sessionId);
  const page = { cdp, width, requests: [], external: [], errors: [] };
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
  await cdp("Emulation.setDeviceMetricsOverride", {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: width < 900,
  });
  if (touch) await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  if (reducedMotion) {
    await cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
  }
  if (!script) await cdp("Emulation.setScriptExecutionDisabled", { value: true });
  on("Runtime.exceptionThrown", (event) => {
    if (event.sessionId === sessionId) page.errors.push(event.params.exceptionDetails.text);
  });
  on("Runtime.consoleAPICalled", (event) => {
    if (event.sessionId !== sessionId || event.params.type !== "error") return;
    page.errors.push(event.params.args.map((arg) => arg.value ?? arg.description).join(" "));
  });
  on("Fetch.requestPaused", async (event) => {
    if (event.sessionId !== sessionId) return;
    const { requestId, request } = event.params;
    const url = new URL(request.url);
    if (url.origin !== origin) {
      page.external.push(request.url);
      await cdp("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
      return;
    }
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = resolve(buildDir, normalize(pathname).replace(/^[/\\]+/, ""));
    if (!file.startsWith(buildDir + "/") || !existsSync(file)) {
      page.requests.push({ url: request.url, status: 404 });
      await cdp("Fetch.fulfillRequest", { requestId, responseCode: 404, body: "" });
      return;
    }
    const body = await readFile(file);
    // A slow connection: the demo's chunk is on its way until the test lets it arrive.
    if (page.demoArrives && /\/site-demo\./.test(pathname)) await page.demoArrives;
    page.requests.push({ url: request.url, status: 200, bytes: body.length });
    await cdp("Fetch.fulfillRequest", {
      requestId,
      responseCode: 200,
      responseHeaders: [
        { name: "Content-Type", value: mime[extname(file)] || "application/octet-stream" },
      ],
      body: body.toString("base64"),
    });
  });
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  return page;
}

async function evaluate(page, expression) {
  const result = await page.cdp("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(`${expression.slice(0, 80)}: ${JSON.stringify(result.exceptionDetails)}`);
  }
  return result.result.value;
}

async function waitFor(page, expression, what) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (await evaluate(page, `Boolean(${expression})`)) return;
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what} at ${page.width}px`);
}

async function load(page, path = "/") {
  await page.cdp("Page.navigate", { url: origin + path });
  await waitFor(page, `document.readyState === "complete"`, "page load");
  await sleep(400);
}

const SECTION = `document.getElementById("try-a-payjoin")`;
const LOUPE = `${SECTION}.querySelector("button[aria-pressed]")`;
const ITEM = `${SECTION}.querySelector('button[aria-label$="Add it to the transaction."]')`;

/** Centre of an element in viewport coordinates. */
const centre = (page, element) =>
  evaluate(
    page,
    `(() => { const box = ${element}.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`,
  );

/** What the demo shows, read from the page as a visitor or a screen reader would get it. */
const read = (page) =>
  evaluate(
    page,
    `(() => {
      const section = ${SECTION};
      const named = section.querySelector('[data-layer="named"]');
      const chain = section.querySelector('[data-layer="chain"]');
      const amounts = (layer) => layer ? [...layer.querySelectorAll("[data-coin] b")].map((b) => b.textContent) : null;
      const live = [...section.querySelectorAll("[aria-live]")].map((p) => p.textContent.trim());
      const loupe = ${LOUPE};
      return {
        amounts: amounts(named),
        chainAmounts: amounts(chain),
        brackets: named.querySelectorAll('[class*="group"]').length,
        chainBrackets: chain ? chain.querySelectorAll('[class*="group"]').length : null,
        reading: live.find((text) => text.startsWith("Read the usual way")),
        loupeOut: loupe ? loupe.getAttribute("aria-pressed") : null,
        focus: document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent?.trim().slice(0, 40),
        height: Math.round(section.getBoundingClientRect().height),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    })()`,
  );

async function mouse(page, type, point, buttons = 0) {
  await page.cdp("Input.dispatchMouseEvent", {
    type,
    x: point.x,
    y: point.y,
    button: type === "mouseMoved" && !buttons ? "none" : "left",
    buttons,
    clickCount: type === "mouseMoved" ? 0 : 1,
  });
}

/** Press on `from`, move to `to` in steps, and release there unless told to keep holding. */
async function drag(page, from, to, { release = true } = {}) {
  await mouse(page, "mouseMoved", from);
  await mouse(page, "mousePressed", from, 1);
  for (let step = 1; step <= 8; step++) {
    await mouse(
      page,
      "mouseMoved",
      { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 },
      1,
    );
  }
  if (release) await mouse(page, "mouseReleased", to);
  await sleep(release ? 900 : 150);
}

async function click(page, point) {
  await mouse(page, "mouseMoved", point);
  await mouse(page, "mousePressed", point, 1);
  await mouse(page, "mouseReleased", point);
  await sleep(900);
}

async function touch(page, type, point) {
  await page.cdp("Input.dispatchTouchEvent", {
    type,
    touchPoints: type === "touchEnd" ? [] : [{ x: point.x, y: point.y }],
  });
}

const keyCodes = { Enter: 13, Escape: 27, " ": 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
async function press(page, key) {
  const code = keyCodes[key];
  const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
  await page.cdp("Input.dispatchKeyEvent", {
    type: text ? "keyDown" : "rawKeyDown",
    key,
    windowsVirtualKeyCode: code,
    ...(text ? { text, unmodifiedText: text } : {}),
  });
  await page.cdp("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode: code });
  await sleep(900);
}

const report = { build: buildDir, widths: {}, screenshots: [] };

/** A picture of the whole demo section, or another element, however tall it is. */
async function shoot(page, name, element = SECTION) {
  await evaluate(page, `${element}.scrollIntoView({ block: "start", behavior: "instant" })`);
  await sleep(100);
  const clip = await evaluate(
    page,
    `(() => { const box = ${element}.getBoundingClientRect();
      return { x: 0, y: box.top + scrollY, width: innerWidth, height: box.height, scale: 1 }; })()`,
  );
  const image = await page.cdp("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true });
  const path = join(shotDir, `${page.width}-${name}.png`);
  await writeFile(path, Buffer.from(image.data, "base64"));
  report.screenshots.push(path);
  // Capturing beyond the viewport resizes it for a moment, and the loupe glides back into
  // place afterwards. Let it finish before anything measures it.
  await sleep(400);
}

async function bringDemoIntoView(page) {
  await evaluate(page, `${SECTION}.scrollIntoView({ block: "start", behavior: "instant" })`);
  await waitFor(page, LOUPE, "the live demo");
  await waitFor(page, `${LOUPE}.hasAttribute("data-ready")`, "the loupe to be placed");
  await sleep(300);
}

/**
 * Out of its socket, the whole loupe, rim to handle, is inside the section's content box. The
 * handle reaches 0.59 of the loupe's width right of its centre.
 */
async function assertLoupeInside(page, what) {
  const { loupe, content } = await evaluate(
    page,
    `(() => { const section = ${SECTION}; const style = getComputedStyle(section);
      const box = section.getBoundingClientRect(); const glass = ${LOUPE}.getBoundingClientRect();
      return {
        loupe: { left: glass.left, right: glass.left + glass.width * 1.09, width: glass.width },
        content: { left: box.left + parseFloat(style.paddingLeft), right: box.right - parseFloat(style.paddingRight) },
      }; })()`,
  );
  const fits = loupe.left >= content.left - 0.5 && loupe.right <= content.right + 0.5;
  assert.ok(fits, `${what}: the loupe leaves the content box at ${page.width}px: ${JSON.stringify({ loupe, content })}`);
}

/** At rest, the loupe's socket keeps clear of the wallet's coin and its hint takes two lines at most. */
async function assertRestingRoom(page) {
  const room = await evaluate(
    page,
    `(() => { const item = ${ITEM}.getBoundingClientRect();
      const socket = ${SECTION}.querySelector("[data-socket]").getBoundingClientRect();
      const hint = ${SECTION}.querySelector("[data-socket] + p");
      const gap = Math.max(socket.left - item.right, item.left - socket.right, socket.top - item.bottom, item.top - socket.bottom);
      return { gap, lines: Math.round(hint.getBoundingClientRect().height / parseFloat(getComputedStyle(hint).lineHeight)) }; })()`,
  );
  assert.ok(room.gap >= 16, `the socket is ${room.gap}px from the wallet at ${page.width}px`);
  assert.ok(room.lines <= 2, `the loupe's hint takes ${room.lines} lines at ${page.width}px`);
  return room;
}

const noErrors = (page, what) =>
  assert.deepEqual(page.errors, [], `${what} at ${page.width}px logged errors`);

async function checkWidth(width) {
  const page = await openPage(width);
  await load(page);
  const initialRequests = [...page.requests];
  assert.deepEqual(
    initialRequests.filter((request) => /site-demo/.test(request.url)),
    [],
    "the demo's code was requested before the section was near the viewport",
  );
  const result = { initialRequests };
  report.widths[width] = result;
  // A base build is only measured; it may still embed the Figma prototype.
  if (initialOnly) return;
  assert.deepEqual(page.external, [], "the homepage requested another origin");

  // Before the demo's code arrives the first scene is already drawn, and nothing moves when it does.
  const stillHeight = (await read(page)).height;
  await bringDemoIntoView(page);
  let now = await read(page);
  assert.equal(now.height, stillHeight, "the section changed height when the live demo loaded");
  assert.deepEqual(now.amounts, ["80,000 sat", "200,000 sat", "100,000 sat", "179,583 sat"]);
  assert.equal(now.brackets, 1);
  assert.equal(now.loupeOut, "false");
  assert.match(now.reading, /Here that is right\.$/);
  assert.equal(now.overflow, 0, "the page scrolls sideways");
  const heights = [now.height];
  await shoot(page, "1");

  // The loupe by keyboard: Enter places it, arrows move it, Escape puts it back.
  await evaluate(page, `${LOUPE}.focus()`);
  await press(page, "Enter");
  now = await read(page);
  assert.equal(now.loupeOut, "true");
  assert.equal(now.chainBrackets, 1);
  await shoot(page, "1-loupe");
  await assertLoupeInside(page, "placed by Enter");
  const before = await centre(page, LOUPE);
  await press(page, "ArrowRight");
  await press(page, "ArrowDown");
  const after = await centre(page, LOUPE);
  assert.ok(after.x > before.x && after.y > before.y, "arrow keys did not move the loupe");
  await assertLoupeInside(page, "moved by arrow keys");
  await press(page, "Escape");
  assert.equal((await read(page)).loupeOut, "false");

  // The coin by mouse: dropped off the transaction it springs back, dropped on it it goes in.
  const item = await centre(page, ITEM);
  await drag(page, item, { x: item.x + 20, y: item.y + (width < 900 ? 250 : 400) });
  assert.equal((await read(page)).amounts.length, 4, "a drop off the transaction added the coin");
  const target = await centre(page, `${SECTION}.querySelector('[data-layer="named"]')`);
  await drag(page, await centre(page, ITEM), target);
  now = await read(page);
  assert.deepEqual(now.amounts, ["80,000 sat", "200,000 sat", "350,000 sat", "450,000 sat", "179,515 sat"]);
  assert.equal(now.brackets, 2, "the bracket did not split");
  assert.match(now.reading, /that amount is not in the transaction\.$/);
  heights.push(now.height);
  result.restingRoom = await assertRestingRoom(page);
  await shoot(page, "2");

  // The loupe by mouse: carried over the transaction, set down there, then carried off it.
  const rest = await centre(page, LOUPE);
  // Over the line between the sender's coins and the visitor's, where the two brackets meet.
  const inputs = await evaluate(
    page,
    `(() => { const box = ${SECTION}.querySelector('[data-layer="named"] [data-coin="coin"]').getBoundingClientRect();
      return { x: box.left + 56, y: box.top - 4 }; })()`,
  );
  await drag(page, rest, inputs, { release: false });
  await shoot(page, "2-loupe-held");
  await assertLoupeInside(page, "held over the join");
  await mouse(page, "mouseReleased", inputs);
  await sleep(500);
  now = await read(page);
  assert.equal(now.loupeOut, "true", "the loupe did not stay on the transaction");
  assert.deepEqual(now.chainAmounts, now.amounts, "the loupe shows different amounts");
  assert.equal(now.chainBrackets, 1, "through the loupe the brackets are not one");
  await shoot(page, "2-loupe");
  await assertLoupeInside(page, "set down on the join");
  const visible = await evaluate(
    page,
    `(() => { const chain = ${SECTION}.querySelector('[data-layer="chain"]');
      const style = (selector) => getComputedStyle(chain.querySelector(selector)).visibility;
      return [style('[class*="who"]'), style('[class*="verdict"]')]; })()`,
  );
  assert.deepEqual(visible, ["hidden", "hidden"], "names show through the loupe");
  const placed = await centre(page, LOUPE);
  await drag(page, placed, { x: placed.x, y: placed.y + 700 });
  assert.equal((await read(page)).loupeOut, "false", "the loupe did not go back to its socket");
  const home = await centre(page, LOUPE);
  assert.ok(Math.hypot(home.x - rest.x, home.y - rest.y) < 2, `the loupe came to rest somewhere else: ${JSON.stringify([rest, home, width])}`);

  // The supplier by keyboard. Focus moves on to what is left to do.
  await evaluate(page, `${ITEM}.focus()`);
  await press(page, "Enter");
  now = await read(page);
  assert.deepEqual(now.amounts, [
    "80,000 sat", "200,000 sat", "350,000 sat", "209,969 sat", "179,515 sat", "240,000 sat",
  ]);
  assert.equal(now.focus, "Start over");
  assert.match(now.reading, /in one transaction instead of two\.$/);
  heights.push(now.height);
  await shoot(page, "3");
  await click(page, await centre(page, LOUPE));
  assert.equal((await read(page)).loupeOut, "true", "a click did not place the loupe");
  await shoot(page, "3-loupe");
  await assertLoupeInside(page, "placed by a click");
  await click(page, await centre(page, LOUPE));

  assert.deepEqual(heights, [heights[0], heights[0], heights[0]], `the section's height changes between scenes: ${heights}`);
  result.sectionHeight = heights[0];

  await evaluate(
    page,
    `[...${SECTION}.querySelectorAll("button")].find((button) => button.textContent === "Start over").focus()`,
  );
  await press(page, "Enter");
  now = await read(page);
  assert.equal(now.amounts.length, 4, "Start over did not go back to the first scene");
  assert.match(now.focus, /^Your coin/);
  noErrors(page, "the mouse and keyboard run");
  result.requests = page.requests;
  await page.cdp("Page.close");
}

async function checkTouch() {
  const page = await openPage(375, { touch: true });
  await load(page);
  await bringDemoIntoView(page);
  const item = await centre(page, ITEM);
  await touch(page, "touchStart", item);
  await touch(page, "touchEnd", item);
  await sleep(900);
  assert.equal((await read(page)).amounts.length, 5, "a tap did not add the coin");
  // A finger on the glass holds the loupe by its handle, so the glass is clear of the finger.
  const rest = await centre(page, LOUPE);
  const finger = await centre(page, `${SECTION}.querySelector('[data-layer="named"] [data-coin="change"]')`);
  await touch(page, "touchStart", rest);
  for (let step = 1; step <= 6; step++) {
    await touch(page, "touchMove", {
      x: rest.x + ((finger.x - rest.x) * step) / 6,
      y: rest.y + ((finger.y - rest.y) * step) / 6,
    });
  }
  await sleep(200);
  const glass = await centre(page, LOUPE);
  assert.ok(finger.x - glass.x > 60 && finger.y - glass.y > 60, "the finger is on the glass");
  await shoot(page, "2-loupe-touch");
  await touch(page, "touchEnd", finger);
  await sleep(500);
  assert.equal((await read(page)).loupeOut, "true");
  // Carried by a finger near the screen's left edge, it is drawn inside the content box over
  // the inputs, and set down there it stays where it was drawn.
  const placed = await centre(page, LOUPE);
  const edge = { x: 24, y: finger.y };
  await touch(page, "touchStart", { x: placed.x + 30, y: placed.y + 30 });
  for (let step = 1; step <= 6; step++) {
    await touch(page, "touchMove", {
      x: placed.x + 30 + ((edge.x - placed.x - 30) * step) / 6,
      y: placed.y + 30 + ((edge.y - placed.y - 30) * step) / 6,
    });
  }
  await sleep(200);
  await assertLoupeInside(page, "carried to the left edge by touch");
  await touch(page, "touchEnd", edge);
  await sleep(500);
  assert.equal((await read(page)).loupeOut, "true", "set down where it was drawn, the loupe went back");
  await assertLoupeInside(page, "set down at the left edge by touch");
  noErrors(page, "the touch run");
  await page.cdp("Page.close");
}

async function checkReducedMotion() {
  const page = await openPage(1280, { reducedMotion: true });
  await load(page);
  await bringDemoIntoView(page);
  await evaluate(page, `${ITEM}.click()`);
  // No landing and no rolling: one frame later the new amounts are final and nothing animates.
  const settled = await evaluate(
    page,
    `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done({
      amounts: [...${SECTION}.querySelectorAll('[data-layer="named"] [data-coin] b')].map((b) => b.textContent),
      animations: document.getAnimations().filter((animation) => ${SECTION}.contains(animation.effect?.target)).length,
    }))))`,
  );
  assert.deepEqual(settled.amounts, ["80,000 sat", "200,000 sat", "350,000 sat", "450,000 sat", "179,515 sat"]);
  assert.equal(settled.animations, 0, "something animates under reduced motion");
  await evaluate(page, `${LOUPE}.click()`);
  await sleep(100);
  assert.equal((await read(page)).loupeOut, "true");
  await shoot(page, "reduced-motion-2-loupe");
  noErrors(page, "the reduced-motion run");
  await page.cdp("Page.close");
}

/** The hero's button takes the reader to the demo, loads it, and starts it over. */
async function checkHeroLink() {
  const page = await openPage(1280);
  await load(page);
  const link = `[...document.querySelectorAll("a")].find((a) => a.textContent.trim() === "Try a Payjoin")`;
  assert.equal(await evaluate(page, `${link}.getAttribute("href")`), "#try-a-payjoin");
  assert.deepEqual(page.requests.filter((request) => /site-demo/.test(request.url)), []);
  await shoot(page, "hero", `${link}.closest("div").parentElement.parentElement`);
  await click(page, await centre(page, link));
  await waitFor(page, LOUPE, "the live demo after the hero link");
  await waitFor(page, `${SECTION}.getBoundingClientRect().top < 120`, "the scroll to the demo");
  const arrived = await evaluate(
    page,
    `({ hash: location.hash, focus: document.activeElement.id, top: Math.round(${SECTION}.getBoundingClientRect().top) })`,
  );
  assert.deepEqual({ hash: arrived.hash, focus: arrived.focus }, { hash: "#try-a-payjoin", focus: "site-demo-title" });
  assert.ok(arrived.top >= 0, "the demo's heading is under the navbar");
  // Used again after the demo has moved on, the link puts it back on its first scene.
  await evaluate(page, `${ITEM}.click()`);
  await sleep(900);
  assert.equal((await read(page)).amounts.length, 5);
  await evaluate(page, `${link}.click()`);
  await sleep(900);
  assert.equal((await read(page)).amounts.length, 4, "the hero link did not start the demo over");
  noErrors(page, "the hero link run");
  await page.cdp("Page.close");

  // Arriving with the fragment already in the address does the same.
  const direct = await openPage(1280);
  await load(direct, "/#try-a-payjoin");
  await waitFor(direct, LOUPE, "the live demo on a fragment URL");
  assert.equal(await evaluate(direct, `document.activeElement.id`), "site-demo-title");
  await direct.cdp("Page.close");
}

/** What the visitor does to the still scene while the demo's code is loading is not lost. */
async function checkSlowLoad() {
  for (const pressed of [true, false]) {
    const page = await openPage(1280);
    let arrive;
    page.demoArrives = new Promise((done) => (arrive = done));
    await load(page);
    await evaluate(page, `${SECTION}.scrollIntoView({ block: "start", behavior: "instant" })`);
    await evaluate(page, `${ITEM}.focus()`);
    if (pressed) await press(page, "Enter");
    await sleep(300);
    assert.equal(await evaluate(page, `Boolean(${LOUPE})`), false, "the live demo arrived early");
    assert.equal((await read(page)).amounts.length, 4);
    arrive();
    await waitFor(page, LOUPE, "the live demo on a slow connection");
    await sleep(900);
    const now = await read(page);
    if (pressed) {
      assert.deepEqual(now.amounts, ["80,000 sat", "200,000 sat", "350,000 sat", "450,000 sat", "179,515 sat"]);
      assert.match(now.focus, /supplier.*Add it to the transaction\.$/, "focus did not follow the coin in");
    } else {
      assert.equal(now.amounts.length, 4);
      assert.match(now.focus, /^Your coin.*Add it to the transaction\.$/, "focus was dropped");
    }
    noErrors(page, "the slow load run");
    await page.cdp("Page.close");
  }
}

async function checkWithoutScript(width) {
  const page = await openPage(width, { script: false });
  await load(page);
  // Script is off in the page, so the debugger reads the DOM in an isolated world.
  const { frameTree } = await page.cdp("Page.getFrameTree");
  const { executionContextId } = await page.cdp("Page.createIsolatedWorld", { frameId: frameTree.frame.id });
  const result = await page.cdp("Runtime.evaluate", {
    contextId: executionContextId,
    returnByValue: true,
    expression: `(() => {
      const section = ${SECTION};
      const shown = (element) => element.getClientRects().length > 0;
      const box = section.getBoundingClientRect();
      return {
        headings: [...section.querySelectorAll("h3")].filter(shown).map((h) => h.textContent),
        drawings: [...section.querySelectorAll('[class*="tx_"]')].filter(shown).length,
        buttons: [...section.querySelectorAll("button")].filter(shown).length,
        records: [...section.querySelectorAll('[class*="record"] [data-coin] b')].map((b) => b.textContent),
        clip: { x: 0, y: box.top + scrollY, width: innerWidth, height: box.height, scale: 1 },
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    })()`,
  });
  const still = result.result.value;
  assert.equal(still.headings.length, 3, "without JavaScript the three scenes are not listed");
  assert.equal(still.drawings, 6, "each scene should be drawn as it happened and as the chain records it");
  assert.equal(still.buttons, 0, "a control is shown that cannot work without JavaScript");
  assert.equal(still.records.length, 4 + 5 + 6);
  assert.equal(still.overflow, 0);
  const image = await page.cdp("Page.captureScreenshot", { format: "png", clip: still.clip, captureBeyondViewport: true });
  const path = join(shotDir, `${width}-nojs.png`);
  await writeFile(path, Buffer.from(image.data, "base64"));
  report.screenshots.push(path);
  await page.cdp("Page.close");
}

try {
  for (const width of widths) await checkWidth(width);
  if (!initialOnly) {
    await checkTouch();
    await checkReducedMotion();
    await checkHeroLink();
    await checkSlowLoad();
    for (const width of widths) await checkWithoutScript(width);
  }
  report.passed = true;
  await writeFile(join(shotDir, "report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(`site demo browser check passed; ${report.screenshots.length} screenshots in ${shotDir}`);
} finally {
  const exited = new Promise((done) => chromium.once("exit", done));
  chromium.kill();
  await exited;
  await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

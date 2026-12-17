/*
 * Moving line fields, drawn with WebGL2 behind the homepage's sections.
 *
 * Two line layers per field, one for each party to a payjoin. Nothing moves on its own: the
 * distance the pointer travels and the page scrolls drifts the lines, and once the visitor
 * stops, the motion eases out and the loop sleeps. Only travel drives them, never where the
 * pointer is: the governor would let a position-driven layer trail the pointer for many seconds
 * after it stopped. The rosettes' centres close in as the hero scrolls away, but they only
 * move towards that position by an amount set by the travel, so they too stop with the input.
 *
 * Moving line patterns can provoke seizures in people with photosensitive epilepsy, so every
 * field is held inside these limits, from WCAG 2.2 SC 2.3.1 and ITU-R BT.1702-3 Annex 1:
 *  - A pattern that fills its field keeps the luminance of its lines within SOFT of the ground,
 *    half the 0.10 at which WCAG counts a change as a flash and ITU counts a pattern as
 *    harmful. At that contrast no pixel can flash however fast the lines move.
 *  - Full-contrast lines only cover small areas: the braided divider.
 *  - A governor caps how often lines cross any one pixel (all layers together) at a rate set per
 *    field: well under WCAG's three a second where the lines are at full contrast, and faster in
 *    the low-contrast fields, where it only bounds how far the lines run after the input.
 *  - The drift driven by travel only ever runs one way. Gratings that drift are far less
 *    provocative than ones that vibrate or reverse. The centres follow the scroll position both
 *    ways, under the same governor.
 *  - prefers-reduced-motion leaves a still frame.
 */

export type Kind = "rosette" | "braid";

const MODE: Record<Kind, number> = { rosette: 0, braid: 1 };

const HEX = { ink: "#2A1520", burg: "#46192B", pink: "#F75394", bone: "#F3EAE4" };
type Lin = [number, number, number];
const s2l = (c: number) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lin = (h: string): Lin => [1, 3, 5].map((i) => s2l(parseInt(h.substr(i, 2), 16))) as Lin;
const lumY = (l: Lin) => 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];

/** Largest luminance difference between the lines and the ground of a pattern that fills its field. */
const SOFT = 0.05;
/** Line crossings per second at any pixel, all layers summed: full-contrast lines, then the low-contrast fields. */
const FMAX = { loud: 2, soft: 10 };
/**
 * Most the targets may run ahead of the drawn state, in line crossings at one pixel. With FMAX
 * it bounds how long the lines keep easing after the visitor stops: the loop sleeps within
 * about three seconds.
 */
const LAG = { loud: 1.5, soft: 8 };
/** Input low-pass time constant, in seconds. */
const TAU = 0.35;
/**
 * Seconds after the last input at which whatever motion is left is dropped and the loop sleeps,
 * however slowly frames arrive, so nothing moves for five seconds or more (WCAG 2.2 SC 2.2.2).
 */
const DEADLINE = 4.5;
/** Most device pixels drawn per CSS pixel. */
const DPR_CAP = 2;

// Ground, sender lines, receiver lines. Each ground matches the field's CSS background
// (styles.module.css), so the canvas fading in over the still image shows no edge.
const PALETTE: Record<number, Lin[]> = {
  0: [lin(HEX.ink), lin(HEX.pink), lin(HEX.bone)],
  1: [lin(HEX.ink), lin(HEX.pink), lin(HEX.bone)],
};
// Sender and receiver alpha where the area is small enough for full contrast.
const LOUD: Record<number, [number, number]> = { 1: [1, 1] };

const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform int uMode;
uniform float uS[6];
uniform vec3 uG,uC1,uC2;uniform vec2 uA;
out vec4 o;
const float PI=3.14159265;
vec3 accC;float accW;float maxW;float maxL;vec3 gnd;
const vec3 LUM=vec3(.2126,.7152,.0722);
// Lines are laid like opaque ink over the ground, not added like light: where layers cross, the
// colour is their weighted mix and its luminance difference from the ground is that of the
// strongest layer alone, so each layer's own limit also bounds every crossing.
void add(float w,vec3 c){accC+=w*(c-gnd);accW+=w;maxW=max(maxW,w);maxL=max(maxL,w*abs(dot(c-gnd,LUM)));}
vec3 resolve(){
  if(accW<=1e-5)return gnd;
  vec3 d=accC/accW;float y=abs(dot(d,LUM));
  return gnd+d*(y>1e-6?maxL/y:maxW);
}
vec3 toS(vec3 l){return mix(l*12.92,1.055*pow(max(l,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,l));}
// Coverage of lines of width w every pitch px along phase phi, antialiased over aa px. Lines
// finer than about two device pixels fade to their mean, so they cannot alias against the
// pixel grid into coarser bands.
float covA(float phi,float pitch,float w,float aa){
  float d=abs(fract(phi/pitch+.5)-.5)*pitch;
  float c=1.-smoothstep(.5*w-.5*aa,.5*w+.5*aa,d);
  return mix(c,w/pitch,smoothstep(.25*pitch,.5*pitch,aa));
}
float cov(float phi,float pitch,float w){return covA(phi,pitch,w,max(fwidth(phi),1e-4));}
// Guilloche rosette: concentric rings whose radius waves with k and k2 petals.
float rosette(vec2 p,vec2 c,float k,float k2,float A,float psi){
  vec2 d=p-c;float r=length(d);float th=atan(d.y,d.x);float env=r/(r+260.);
  return r+A*env*(sin(k*th+psi)+.45*sin(k2*th-.7*psi));
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  accC=vec3(0.);accW=0.;maxW=0.;maxL=0.;gnd=uG;
  if(uMode==0){
    add(cov(rosette(p,vec2(uS[2],uS[3]),9.,5.,55.,uS[0]),5.,1.5)*uA.x,uC1);
    add(cov(rosette(p,vec2(uS[4],uS[5]),10.,7.,55.,uS[1]),5.,1.5)*uA.y,uC2);
  } else {
    float h=uRes.y,lam=180.;
    float w1=(p.y-.5*h)-.32*h*sin(2.*PI*p.x/lam+uS[0]);
    float w2=(p.y-.5*h)-.32*h*sin(2.*PI*p.x/lam+uS[1]+PI);
    add(cov(w1,4.,1.3)*(1.-smoothstep(10.,12.,abs(w1))),uC1);
    add(cov(w2,4.,1.3)*(1.-smoothstep(10.,12.,abs(w2)))*.9,uC2);
    add(max(1.-smoothstep(.6,1.4,abs(p.y-1.5)),1.-smoothstep(.6,1.4,abs(p.y-(h-1.5)))),uC2);
  }
  o=vec4(toS(resolve()),1.);
}`;

/**
 * Visitor input for one frame: pointer travel plus scroll travel since the last frame, in CSS px,
 * and how far the field has scrolled up out of view, from 0 (top in place) to 1 (gone). Without
 * `prog` the field's own position is used.
 */
export type Input = { travel: number; prog?: number };

type Field = {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
  mode: number;
  /** Drawn parameters, targets, and the running sum of travel-driven targets. */
  s: number[];
  t: number[];
  acc: number[];
  /** Per layer: the most any pixel's line phase moves per unit of each parameter, and line pitch. */
  k: { K: number[][]; pitch: number[] };
  W: number;
  H: number;
  dpr: number;
  visible: boolean;
  /** The field is being resized, or its WebGL context was lost: the still image shows. */
  resizing: boolean;
  lost: boolean;
  rate: number;
  peakRate: number;
  lag: number;
};

// Rosette: the two turns, and how far the centres have closed in (0 apart, 1 closest).
// Braid: the two phases.
const PARAMS: Record<number, number> = { 0: 3, 1: 2 };
// Parameters driven by accumulated travel. The governor pulls these back when they run too far
// ahead; the rest follow from the field's size.
const MONO: Record<number, number[]> = { 0: [1, 1, 1], 1: [1, 1] };
/** The state drawn for the still frame (and the first frame before any input). */
const STILL_ACC: Record<number, number[]> = {
  0: [1.1, -0.8, 0],
  1: [1.2, -1.2],
};
/**
 * Each rosette centre's distance from the middle of the field, as a share of its width, when
 * apart and how much of that closes as the hero scrolls away. The ring sets overlap everywhere;
 * where the centres are close the fringes between them grow wide.
 */
const SEP = { apart: 0.17, close: 0.12 };
/** Share of the field's height scrolled away at which the centres are closest. */
const CLOSE_AT = 0.6;
const STILL_INPUT: Input = { travel: 0 };
const loud = (mode: number) => mode in LOUD;

function sensitivity(mode: number, W: number, H: number) {
  if (mode === 0) {
    // 55 * (1 + 0.45 * 0.7) px per radian of turn. A centre moved 1 px moves the rings up to
    // 1 + 55 * (9 + 0.45 * 5) / 260 px (most near the centre, where the petals swing), and closing
    // in fully moves each centre SEP.close * W.
    const c = 3.7 * SEP.close * W;
    return { K: [[72.3, 0, c], [0, 72.3, c]], pitch: [5, 5] };
  }
  return { K: [[0.32 * H, 0], [0, 0.32 * H]], pitch: [4, 4] };
}

function targets(f: Field, I: Input) {
  const { t, acc: a, H } = f;
  const d = I.travel;
  if (f.mode === 0) {
    // The two rosettes turn in opposite directions with travel; their fringes move where the
    // ring sets overlap, between the centres.
    a[0] += d * 0.008;
    a[1] -= d * 0.006;
    // The centres close in towards where the scroll position puts them, at most a little faster
    // than scrolling there would, so pointer travel can finish a move the governor held back.
    const goal = Math.min(1, Math.max(0, (I.prog ?? 0) / CLOSE_AT));
    const most = (2 * d) / (CLOSE_AT * Math.max(H, 1));
    a[2] += Math.max(-most, Math.min(most, goal - a[2]));
    t[0] = a[0];
    t[1] = a[1];
    t[2] = a[2];
  } else {
    a[0] += d * 0.006;
    a[1] -= d * 0.006;
    t[0] = a[0];
    t[1] = a[1];
  }
}

/** Move the drawn state towards the targets, no faster than the field's line-crossing limit. */
function govern(f: Field, dt: number) {
  const { K, pitch } = f.k;
  const { s, t } = f;
  const mono = MONO[f.mode];
  const fmax = loud(f.mode) ? FMAX.loud : FMAX.soft;
  const maxLag = loud(f.mode) ? LAG.loud : LAG.soft;
  // A pixel sees every layer's lines cross it, so the rates add.
  const rate = (d: number[]) =>
    K.reduce((tot, row, l) => tot + row.reduce((sum, k, i) => sum + k * Math.abs(d[i]), 0) / pitch[l], 0);
  const lag = t.map((v, i) => v - s[i]);
  const lr = rate(lag);
  if (lr > maxLag) {
    const scale = maxLag / lr;
    for (let i = 0; i < s.length; i++) {
      if (!mono[i]) continue;
      f.acc[i] = s[i] + lag[i] * scale;
      t[i] = f.acc[i];
      lag[i] *= scale;
    }
  }
  const a = 1 - Math.exp(-dt / TAU);
  const step = lag.map((x) => x * a);
  const fr = rate(step) / dt;
  const sc = fr > fmax ? fmax / fr : 1;
  for (let i = 0; i < s.length; i++) s[i] += step[i] * sc;
  f.rate = fr * sc;
  f.peakRate = Math.max(f.peakRate, f.rate);
  f.lag = rate(lag);
}

function alphas(mode: number): [number, number] {
  const [g, c1, c2] = PALETTE[mode];
  const clamp = (c: Lin) => Math.min(1, SOFT / Math.max(1e-6, Math.abs(lumY(c) - lumY(g))));
  return LOUD[mode] || [clamp(c1), clamp(c2)];
}

function makeField(el: HTMLElement, canvas = document.createElement("canvas")): Field | null {
  const kind = el.dataset.pattern as Kind;
  if (!(kind in MODE)) return null;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
    return sh;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "link");
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u: Field["u"] = {};
  for (const name of ["uRes", "uDpr", "uMode", "uS", "uG", "uC1", "uC2", "uA"]) {
    u[name] = gl.getUniformLocation(program, name);
  }
  const mode = MODE[kind];
  const n = PARAMS[mode];
  const [g, c1, c2] = PALETTE[mode];
  gl.uniform1i(u.uMode, mode);
  gl.uniform3fv(u.uG, g);
  gl.uniform3fv(u.uC1, c1);
  gl.uniform3fv(u.uC2, c2);
  gl.uniform2fv(u.uA, alphas(mode));
  return {
    el, canvas, gl, u, mode,
    s: new Array(n).fill(0), t: new Array(n).fill(0), acc: STILL_ACC[mode].slice(),
    k: sensitivity(mode, 1, 1), W: 0, H: 0, dpr: 0, visible: true, resizing: false, lost: false, rate: 0, peakRate: 0, lag: 0,
  };
}

/** Size the canvas to its field; on first layout, start from the still frame's state. */
const dprOf = () => Math.min(window.devicePixelRatio || 1, DPR_CAP);

function layout(f: Field, W = f.el.clientWidth, H = f.el.clientHeight, dpr = dprOf()) {
  if (W === f.W && H === f.H && dpr === f.dpr) return false;
  const first = f.W === 0;
  f.W = W;
  f.H = H;
  f.dpr = dpr;
  f.canvas.width = Math.round(W * dpr);
  f.canvas.height = Math.round(H * dpr);
  f.k = sensitivity(f.mode, W, H);
  if (first) {
    targets(f, STILL_INPUT);
    f.s = f.t.slice();
  } else {
    // Keep the travel-driven state; the parameters that follow the field's size jump to it at
    // once rather than drifting there under the governor.
    targets(f, STILL_INPUT);
    MONO[f.mode].forEach((mono, i) => {
      if (!mono) f.s[i] = f.t[i];
    });
  }
  return true;
}

/** How far the field has scrolled up out of view: 0 while its top is in place, 1 once it is gone. */
function progOf(f: Field) {
  const r = f.el.getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(r.height, 1)));
}

function draw(f: Field) {
  const { gl, u } = f;
  gl.viewport(0, 0, f.canvas.width, f.canvas.height);
  gl.uniform2f(u.uRes, f.W, f.H);
  gl.uniform1f(u.uDpr, f.dpr);
  const s = new Float32Array(6);
  if (f.mode === 0) {
    const half = f.W * (SEP.apart - SEP.close * f.s[2]);
    s.set([f.s[0], f.s[1], f.W / 2 - half, f.H / 2, f.W / 2 + half, f.H / 2]);
  } else s.set(f.s);
  gl.uniform1fv(u.uS, s);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

export type Engine = {
  /** Advance every visible field by dt seconds with the given input (for measurement). */
  step(dt: number, input: Partial<Input>): { rate: number; peakRate: number }[];
  stop(): void;
};

/**
 * Start drawing into every `[data-pattern]` element under root. Fields whose canvas cannot get
 * WebGL2 keep their still image. With `manual`, nothing runs until `step` is called. `travel` is
 * input made before this code loaded, played as the first frame's travel, and `at` is when the
 * last of it was made (a performance.now() time), from which the settle deadline counts.
 */
export function start(
  root: ParentNode,
  { manual = false, travel: early = 0, at = performance.now() } = {},
): Engine {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fields: Field[] = [];
  root.querySelectorAll<HTMLElement>("[data-pattern]").forEach((el) => {
    let f: Field | null = null;
    try {
      f = makeField(el);
    } catch {
      f = null;
    }
    if (!f) return;
    f.canvas.setAttribute("aria-hidden", "true");
    el.appendChild(f.canvas);
    layout(f);
    draw(f);
    fields.push(f);
  });

  let travel = early;
  let lastInput = at;
  let px: number | null = null;
  let py = 0;
  let lastY = window.scrollY;
  let raf = 0;
  let last = 0;

  // Under reduced motion the still image shows.
  const show = () => {
    for (const f of fields) f.canvas.dataset.on = reduced.matches || f.resizing || f.lost ? "0" : "1";
  };
  const live = (f: Field) => f.visible && !f.resizing && !f.lost;

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.2, (now - last) / 1000) : 1 / 60;
    last = now;
    const d = travel;
    travel = 0;
    let busy = d > 0;
    const late = (now - lastInput) / 1000 > DEADLINE;
    for (const f of fields) {
      if (!live(f)) continue;
      if (late) {
        drop(f);
        continue;
      }
      targets(f, { travel: d, prog: progOf(f) });
      govern(f, dt);
      draw(f);
      // A lag of 0.01 line crossings is a twentieth of a pixel or less: nothing visible is left.
      if (f.lag > 0.01) busy = true;
    }
    // Sleep once every field has settled; the next input wakes the loop.
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  // Stop where the lines are: the targets come back to the drawn state, which does not move.
  const drop = (f: Field) => {
    f.acc = f.s.slice();
    f.t = f.s.slice();
    f.lag = 0;
  };
  const wake = () => {
    lastInput = performance.now();
    if (!raf && !reduced.matches && !manual) raf = requestAnimationFrame(frame);
  };

  // Travel made while the lines are held still is dropped, not played back later.
  const onPointer = (e: PointerEvent) => {
    // A finger on the glass is scrolling the page; only a mouse or pen steers the lines.
    if (e.pointerType === "touch") return;
    if (px !== null && !reduced.matches) travel += Math.hypot(e.clientX - px, e.clientY - py);
    px = e.clientX;
    py = e.clientY;
    wake();
  };
  const onScroll = () => {
    const y = window.scrollY;
    if (!reduced.matches) travel += Math.abs(y - lastY);
    lastY = y;
    wake();
  };
  // A new size moves every line at once, outside the governor. So while a field changes size,
  // its canvas fades back to the still image, and it is redrawn at the new size and fades in
  // again once the size has held for a moment.
  let settle = 0;
  const onResize = () => {
    for (const f of fields) {
      if (f.el.clientWidth !== f.W || f.el.clientHeight !== f.H || dprOf() !== f.dpr) f.resizing = true;
    }
    show();
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      for (const f of fields) {
        if (!f.resizing) continue;
        layout(f);
        draw(f);
        f.resizing = false;
      }
      show();
    }, 300);
  };
  const ro = new ResizeObserver(onResize);
  // A hidden page gets no frames; motion left over from before is dropped, not played on return.
  const onVisibility = () => {
    if (!document.hidden) return;
    travel = 0;
    fields.forEach(drop);
  };
  // Motion held back by reduced motion is dropped, not played if the setting is turned off.
  const onReduced = () => {
    show();
    if (!reduced.matches) return;
    travel = 0;
    fields.forEach(drop);
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  };
  // A field out of view is not drawn, and motion it had left is dropped rather than played when
  // it comes back.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const f = fields.find((x) => x.el === e.target);
      if (!f) continue;
      f.visible = e.isIntersecting;
      if (!f.visible) drop(f);
    }
  });
  fields.forEach((f) => {
    io.observe(f.el);
    ro.observe(f.el);
    f.canvas.addEventListener("webglcontextlost", () => {
      f.lost = true;
      show();
    });
  });
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  reduced.addEventListener("change", onReduced);
  // Not wake(): the deadline counts from the input itself, so travel made long before a slow load
  // finished is dropped on the first frame instead of starting motion.
  if (travel > 0 && !reduced.matches && !manual) raf = requestAnimationFrame(frame);
  // The canvas fades in over the still image once its first frame is drawn.
  requestAnimationFrame(show);

  return {
    step(dt, input) {
      for (const f of fields) {
        layout(f);
        targets(f, { travel: 0, prog: progOf(f), ...input });
        govern(f, dt);
        draw(f);
      }
      return fields.map((f) => ({ rate: f.rate, peakRate: f.peakRate }));
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onReduced);
      for (const f of fields) {
        f.gl.getExtension("WEBGL_lose_context")?.loseContext();
        f.canvas.remove();
      }
    },
  };
}

/**
 * Draw each kind once in its still state at a fixed size and return it as a WebP data URL.
 * The still images the page shows before this code loads, without JavaScript and under reduced
 * motion are made with this (scripts/render-pattern-stills.mjs).
 */
export function renderStills(sizes: Partial<Record<Kind, [number, number]>>): Partial<Record<Kind, string>> {
  const out: Partial<Record<Kind, string>> = {};
  for (const kind of Object.keys(sizes) as Kind[]) {
    const el = document.createElement("div");
    el.dataset.pattern = kind;
    const f = makeField(el);
    if (!f) continue;
    const [W, H] = sizes[kind]!;
    layout(f, W, H, 1);
    draw(f);
    out[kind] = f.canvas.toDataURL("image/webp", 0.45);
    f.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return out;
}

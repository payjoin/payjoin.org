/*
 * Moving guilloche and dazzle line fields, drawn with WebGL2 behind the homepage's sections.
 *
 * Two line layers per field, one for each party to a payjoin. Nothing moves on its own: the
 * distance the pointer travels and the page scrolls turns and drifts the lines, and once the
 * visitor stops, the motion eases out and the loop sleeps. Only travel drives them, never where
 * the pointer is: the governor would let a position-driven layer trail the pointer for many
 * seconds after it stopped.
 *
 * Moving line patterns can provoke seizures in people with photosensitive epilepsy, so every
 * field is held inside these limits, from WCAG 2.2 SC 2.3.1 and ITU-R BT.1702-3 Annex 1:
 *  - A pattern that fills the field and moves keeps the luminance of its light and dark lines
 *    within BUDGET of each other (half of the 0.10 at which ITU counts a pattern as harmful).
 *  - Full-contrast lines only cover small areas: the bond band's medallion and rosettes and the
 *    braided divider.
 *  - A governor caps how often lines cross any one pixel at FMAX per second, all layers
 *    together, which keeps every pixel under WCAG's three flashes a second.
 *  - Input is low-passed and the drift driven by travel only ever runs one way. Gratings that
 *    drift are far less provocative than ones that vibrate or reverse.
 *  - prefers-reduced-motion and the pause control leave a still frame.
 */

export type Kind = "rosette" | "dazzle" | "bond" | "braid";

const MODE: Record<Kind, number> = { rosette: 0, dazzle: 1, braid: 3, bond: 5 };

const HEX = { ink: "#2A1520", burg: "#46192B", mauve: "#6A394C", pink: "#F75394", bone: "#F3EAE4" };
type Lin = [number, number, number];
const s2l = (c: number) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lin = (h: string): Lin => [1, 3, 5].map((i) => s2l(parseInt(h.substr(i, 2), 16))) as Lin;
const lumY = (l: Lin) => 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
const mixLin = (a: Lin, b: Lin, t: number): Lin => a.map((v, i) => v + (b[i] - v) * t) as Lin;

/** Largest luminance difference between the lines and the ground of a pattern that fills its field. */
const BUDGET = 0.05;
/** Line crossings per second at any pixel, all layers summed. */
const FMAX = 2.0;
/** Input low-pass time constant, in seconds. */
const TAU = 0.35;
/**
 * Most the targets may run ahead of the drawn state, in line crossings at one pixel. It bounds
 * how long the lines keep easing after the visitor stops: most of the motion is over within a
 * second, and the loop sleeps within about two.
 */
const LAG = 1.5;

// Ground, sender lines, receiver lines, third colour. Each ground matches the CSS background of
// the section the field sits in, so the canvas fading in over the still image shows no edge.
const PALETTE: Record<number, Lin[]> = {
  0: [lin(HEX.burg), lin(HEX.pink), lin(HEX.bone), lin(HEX.mauve)],
  // The dazzle shapes are two ground tones, mauve and a quarter step towards burgundy.
  1: [lin(HEX.mauve), lin(HEX.pink), lin(HEX.bone), mixLin(lin(HEX.mauve), lin(HEX.burg), 0.25)],
  3: [lin(HEX.ink), lin(HEX.pink), lin(HEX.bone), lin(HEX.mauve)],
  5: [lin(HEX.burg), lin(HEX.pink), lin(HEX.bone), lin(HEX.mauve)],
};
// Sender and receiver alpha where the area is small enough for full contrast.
const LOUD: Record<number, [number, number]> = { 3: [1, 1], 5: [0.85, 0.85] };

const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform int uMode;
uniform float uS[6];
uniform vec3 uG,uC1,uC2,uC3;uniform vec3 uA;
out vec4 o;
const float PI=3.14159265;
vec3 accC;float accW;float maxW;vec3 gnd;
// Lines are laid like opaque ink over the ground, not added like light, so where layers cross
// the result is no brighter than the strongest of them.
void add(float w,vec3 c){accC+=w*(c-gnd);accW+=w;maxW=max(maxW,w);}
vec3 resolve(){return accW>1e-5?gnd+accC/accW*maxW:gnd;}
vec3 toS(vec3 l){return mix(l*12.92,1.055*pow(max(l,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,l));}
// Coverage of lines of width w every pitch px along phase phi. Lines finer than about two device
// pixels fade to their mean, so they cannot alias against the pixel grid into coarser bands.
float cov(float phi,float pitch,float w){
  float aa=max(fwidth(phi),1e-4);
  float d=abs(fract(phi/pitch+.5)-.5)*pitch;
  float c=1.-smoothstep(.5*w-.5*aa,.5*w+.5*aa,d);
  return mix(c,w/pitch,smoothstep(.25*pitch,.5*pitch,aa));
}
// Guilloche rosette: concentric rings whose radius waves with k and k2 petals.
float rosette(vec2 p,vec2 c,float k,float k2,float A,float psi){
  vec2 d=p-c;float r=length(d);float th=atan(d.y,d.x);float env=r/(r+260.);
  return r+A*env*(sin(k*th+psi)+.45*sin(k2*th-.7*psi));
}
float h1(float n){return fract(sin(n*127.1+.3)*43758.5453);}
// Dazzle shards: five straight cuts through the field, each region numbered by its sides.
float shard(vec2 q,float L){
  float id=0.;
  for(int i=0;i<5;i++){float fi=float(i);
    float an=h1(fi*1.31+L*17.7)*PI;vec2 n=vec2(cos(an),sin(an));
    float of=(h1(fi*3.17+L*5.71)-.5)*.9;
    id+=step(0.,dot(q,n)-of)*exp2(fi);}
  return id;
}
vec2 dir(float a){return vec2(cos(a),sin(a));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  accC=vec3(0.);accW=0.;maxW=0.;gnd=uG;
  vec2 C=.5*uRes;
  if(uMode==0){
    add(cov(rosette(p,vec2(uS[2],uS[3]),9.,5.,55.,uS[0]),5.,1.5)*uA.x,uC1);
    add(cov(rosette(p,vec2(uS[4],uS[5]),10.,7.,55.,uS[1]),5.,1.5)*uA.y,uC2);
  } else if(uMode==1){
    vec2 q=(p-C)/uRes.y;
    gnd=mix(uG,uC3,step(.5,h1(shard(q*1.3+.2,3.)*3.9+1.)));
    float a1=h1(shard(q,1.)*1.7+3.)*PI+uS[0];
    float a2=h1(shard(q,2.)*2.3+9.)*PI+uS[1];
    add(cov(dot(p-C,dir(a1))+uS[2],6.,1.6)*uA.x,uC1);
    add(cov(dot(p-C,dir(a2))+uS[3],6.,1.6)*uA.y,uC2);
  } else if(uMode==3){
    float h=uRes.y,lam=180.;
    float w1=(p.y-.5*h)-.32*h*sin(2.*PI*p.x/lam+uS[0]);
    float w2=(p.y-.5*h)-.32*h*sin(2.*PI*p.x/lam+uS[1]+PI);
    add(cov(w1,4.,1.3)*(1.-smoothstep(10.,12.,abs(w1))),uC1);
    add(cov(w2,4.,1.3)*(1.-smoothstep(10.,12.,abs(w2)))*.9,uC2);
    add(max(1.-smoothstep(.6,1.4,abs(p.y-1.5)),1.-smoothstep(.6,1.4,abs(p.y-(h-1.5)))),uC2);
  } else {
    // Bond band: a still lathe tint edge to edge, still sender and receiver rosettes, and a
    // medallion where a 24-petal and a 25-petal rosette turn against each other.
    float H=uRes.y,W=uRes.x;
    float ft=p.y+5.*sin(p.x/31.+2.*sin(p.y/47.))+3.*sin(p.x/9.7);
    add(cov(ft,3.,.9)*uA.z,uC3);
    float R=min(.36*H,.15*W),RM=min(.44*H,.2*W);
    vec2 cl=vec2(.17*W,.5*H),cr=vec2(.83*W,.5*H);
    float il=1.-smoothstep(R-1.,R+1.,length(p-cl)),ir=1.-smoothstep(R-1.,R+1.,length(p-cr));
    float im=1.-smoothstep(RM-1.,RM+1.,length(p-C));
    add(il*cov(rosette(p,cl,18.,7.,14.,.9),3.2,1.1)*uA.x,uC1);
    add(ir*cov(rosette(p,cr,19.,8.,14.,-.7),3.2,1.1)*uA.y,uC2);
    add(im*cov(rosette(p,C,24.,9.,14.,uS[0]),3.4,1.1)*uA.x,uC1);
    add(im*cov(rosette(p,C,25.,11.,14.,-uS[0]),3.4,1.1)*uA.y,uC2);
    for(int s=0;s<2;s++){float y0=s==0?14.:H-14.;
      float b1=(p.y-y0)-5.*sin(2.*PI*p.x/64.),b2=(p.y-y0)-5.*sin(2.*PI*p.x/64.+PI);
      add(cov(b1,3.,1.)*(1.-smoothstep(5.,6.,abs(b1))),uC1);
      add(cov(b2,3.,1.)*(1.-smoothstep(5.,6.,abs(b2)))*.85,uC2);}
    float fr=min(min(p.x,W-p.x),min(p.y,H-p.y));
    add(1.-smoothstep(.5,1.3,abs(fr-24.)),uC2);
    add(1.-smoothstep(.5,1.3,abs(length(p-cl)-R)),uC1);
    add(1.-smoothstep(.5,1.3,abs(length(p-cr)-R)),uC2);
  }
  o=vec4(toS(resolve()),1.);
}`;

/** Visitor input for one frame: pointer travel plus scroll travel since the last frame, in CSS px. */
export type Input = { travel: number };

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

const PARAMS: Record<number, number> = { 0: 6, 1: 4, 3: 2, 5: 1 };
// Parameters driven by accumulated travel. The governor pulls these back when they run too far
// ahead; the rest follow from them or from the field's size.
const MONO: Record<number, number[]> = { 0: [1, 1, 0, 0, 0, 0], 1: [1, 1, 1, 1], 3: [1, 1], 5: [1] };
/** The state drawn for the still frame (and the first frame before any input). */
const STILL_ACC: Record<number, number[]> = { 0: [1.1, -0.8, 0, 0, 0, 0], 1: [0.04, -0.024, 30, -20], 3: [1.2, -1.2], 5: [0.5] };
const STILL_INPUT: Input = { travel: 0 };

function sensitivity(mode: number, W: number, H: number) {
  const R = Math.hypot(W, H) / 2;
  switch (mode) {
    case 0:
      // 55 * (1 + 0.45 * 0.7) px per radian of turn; about 3.7 px per px a centre moves.
      return { K: [[72.3, 0, 3.7, 3.7, 0, 0], [0, 72.3, 0, 0, 4.1, 4.1]], pitch: [5, 5] };
    case 1:
      return { K: [[R, 0, 1, 0], [0, R, 0, 1]], pitch: [6, 6] };
    case 3:
      return { K: [[0.32 * H, 0], [0, 0.32 * H]], pitch: [4, 4] };
    default:
      // Both medallion layers turn with the one parameter, in opposite directions.
      return { K: [[18.4], [18.4]], pitch: [3.4, 3.4] };
  }
}

function targets(f: Field, I: Input) {
  const { t, acc: a, W, H } = f;
  const d = I.travel;
  switch (f.mode) {
    case 0: {
      // The two rosettes turn in opposite directions with travel; their fringes move where the
      // ring sets overlap, between the centres.
      a[0] += d * 0.004;
      a[1] -= d * 0.003;
      t[0] = a[0];
      t[1] = a[1];
      const sep = Math.min(0.2 * W, 0.6 * H);
      t[2] = W / 2 - sep;
      t[3] = H / 2;
      t[4] = W / 2 + sep;
      t[5] = H / 2;
      break;
    }
    case 1:
      a[0] += d * 2e-5;
      a[1] -= d * 1.2e-5;
      a[2] += d * 0.02;
      a[3] -= d * 0.015;
      t[0] = a[0];
      t[1] = a[1];
      t[2] = a[2];
      t[3] = a[3];
      break;
    case 3:
      a[0] += d * 0.006;
      a[1] -= d * 0.006;
      t[0] = a[0];
      t[1] = a[1];
      break;
    default:
      a[0] += d * 0.0015;
      t[0] = a[0];
  }
}

/** Move the drawn state towards the targets, no faster than FMAX line crossings per second. */
function govern(f: Field, dt: number) {
  const { K, pitch } = f.k;
  const { s, t } = f;
  const mono = MONO[f.mode];
  // A pixel sees every layer's lines cross it, so the rates add.
  const rate = (d: number[]) =>
    K.reduce((tot, row, l) => tot + row.reduce((sum, k, i) => sum + k * Math.abs(d[i]), 0) / pitch[l], 0);
  const lag = t.map((v, i) => v - s[i]);
  const lr = rate(lag);
  if (lr > LAG) {
    const scale = LAG / lr;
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
  const sc = fr > FMAX ? FMAX / fr : 1;
  for (let i = 0; i < s.length; i++) s[i] += step[i] * sc;
  f.rate = fr * sc;
  f.peakRate = Math.max(f.peakRate, f.rate);
  f.lag = rate(lag);
}

function alphas(mode: number): [number, number, number] {
  const [g, c1, c2, c3] = PALETTE[mode];
  let budget = BUDGET;
  // The dazzle's two ground tones spend part of the budget.
  if (mode === 1) budget -= Math.abs(lumY(c3) - lumY(g));
  const clamp = (c: Lin) => Math.min(1, budget / Math.max(1e-6, Math.abs(lumY(c) - lumY(g))));
  const [a1, a2] = LOUD[mode] || [clamp(c1), clamp(c2)];
  return [a1, a2, mode === 1 ? 1 : clamp(c3)];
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
  for (const name of ["uRes", "uDpr", "uMode", "uS", "uG", "uC1", "uC2", "uC3", "uA"]) {
    u[name] = gl.getUniformLocation(program, name);
  }
  const mode = MODE[kind];
  const n = PARAMS[mode];
  const [g, c1, c2, c3] = PALETTE[mode];
  gl.uniform1i(u.uMode, mode);
  gl.uniform3fv(u.uG, g);
  gl.uniform3fv(u.uC1, c1);
  gl.uniform3fv(u.uC2, c2);
  gl.uniform3fv(u.uC3, c3);
  gl.uniform3fv(u.uA, alphas(mode));
  return {
    el, canvas, gl, u, mode,
    s: new Array(n).fill(0), t: new Array(n).fill(0), acc: STILL_ACC[mode].slice(),
    k: sensitivity(mode, 1, 1), W: 0, H: 0, dpr: 0, visible: true, resizing: false, lost: false, rate: 0, peakRate: 0, lag: 0,
  };
}

/** Size the canvas to its field; on first layout, start from the still frame's state. */
function layout(f: Field, W = f.el.clientWidth, H = f.el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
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

function draw(f: Field) {
  const { gl, u } = f;
  gl.viewport(0, 0, f.canvas.width, f.canvas.height);
  gl.uniform2f(u.uRes, f.W, f.H);
  gl.uniform1f(u.uDpr, f.dpr);
  const s = new Float32Array(6);
  s.set(f.s);
  gl.uniform1fv(u.uS, s);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

export type Engine = {
  /** Advance every visible field by dt seconds with the given input (for measurement). */
  step(dt: number, input: Partial<Input>): { rate: number; peakRate: number }[];
  pause(paused: boolean): void;
  stop(): void;
};

/**
 * Start drawing into every `[data-pattern]` element under root. Fields whose canvas cannot get
 * WebGL2 keep their still image. With `manual`, nothing runs until `step` is called.
 */
export function start(root: ParentNode, { manual = false } = {}): Engine {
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

  let paused = false;
  let travel = 0;
  let px: number | null = null;
  let py = 0;
  let lastY = window.scrollY;
  let raf = 0;
  let last = 0;

  const still = () => paused || reduced.matches;
  // Under reduced motion the still image shows; a paused canvas keeps its last frame.
  const show = () => {
    for (const f of fields) f.canvas.dataset.on = reduced.matches || f.resizing || f.lost ? "0" : "1";
  };
  const live = (f: Field) => f.visible && !f.resizing && !f.lost;

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const d = travel;
    travel = 0;
    let busy = d > 0;
    for (const f of fields) {
      if (!live(f)) continue;
      targets(f, { travel: d });
      govern(f, dt);
      draw(f);
      // A lag of 0.01 line crossings is a twentieth of a pixel or less: nothing visible is left.
      if (f.lag > 0.01) busy = true;
    }
    // Sleep once every field has settled; the next input wakes the loop.
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const wake = () => {
    if (!raf && !still() && !manual) raf = requestAnimationFrame(frame);
  };

  // Travel made while the lines are held still is dropped, not played back later.
  const onPointer = (e: PointerEvent) => {
    // A finger on the glass is scrolling the page; only a mouse or pen steers the lines.
    if (e.pointerType === "touch") return;
    if (px !== null && !still()) travel += Math.hypot(e.clientX - px, e.clientY - py);
    px = e.clientX;
    py = e.clientY;
    wake();
  };
  const onScroll = () => {
    const y = window.scrollY;
    if (!still()) travel += Math.abs(y - lastY);
    lastY = y;
    wake();
  };
  // A new size moves every line at once, outside the governor. So while a field changes size,
  // its canvas fades back to the still image, and it is redrawn at the new size and fades in
  // again once the size has held for a moment.
  let settle = 0;
  const onResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const f of fields) {
      if (f.el.clientWidth !== f.W || f.el.clientHeight !== f.H || dpr !== f.dpr) f.resizing = true;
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
  const onReduced = () => {
    show();
    if (still() && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const f = fields.find((x) => x.el === e.target);
      if (f) f.visible = e.isIntersecting;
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
  reduced.addEventListener("change", onReduced);
  // The canvas fades in over the still image once its first frame is drawn.
  requestAnimationFrame(show);

  return {
    step(dt, input) {
      for (const f of fields) {
        layout(f);
        targets(f, { travel: 0, ...input });
        govern(f, dt);
        draw(f);
      }
      return fields.map((f) => ({ rate: f.rate, peakRate: f.peakRate }));
    },
    pause(p) {
      paused = p;
      onReduced();
      if (!p) wake();
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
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
export function renderStills(sizes: Record<Kind, [number, number]>): Partial<Record<Kind, string>> {
  const out: Partial<Record<Kind, string>> = {};
  for (const kind of Object.keys(sizes) as Kind[]) {
    const el = document.createElement("div");
    el.dataset.pattern = kind;
    const f = makeField(el);
    if (!f) continue;
    const [W, H] = sizes[kind];
    layout(f, W, H, 1);
    draw(f);
    out[kind] = f.canvas.toDataURL("image/webp", 0.45);
    f.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return out;
}

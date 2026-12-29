import { useEffect, useRef } from "react";
import { SubscribeForm } from "../SubscribeForm";
import styles from "./styles.module.css";

const RINGS = 46;
const PETALS = 18;

/** Two sets of waved rings, out of phase, so they cross like the engraving on a banknote. */
function drawRosettes(canvas: HTMLCanvasElement) {
  const width = canvas.clientWidth;
  const context = canvas.getContext("2d");
  if (!width || !context) return;
  const pixels = Math.round(width * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.width = canvas.height = pixels;
  context.scale(pixels / 1000, pixels / 1000);
  context.strokeStyle = getComputedStyle(canvas).color;
  context.lineWidth = 1200 / width;
  for (const direction of [1, -1]) {
    for (let ring = 0; ring < RINGS; ring++) {
      const radius = 60 + ring * 10.4;
      const wave = 9 + ring * 0.42;
      const phase = ring * 0.45 * direction;
      context.beginPath();
      for (let step = 0; step < 720; step++) {
        const angle = (step / 360) * Math.PI;
        const r = radius + wave * Math.sin(angle * PETALS + phase);
        context.lineTo(500 + r * Math.cos(angle), 500 + r * Math.sin(angle));
      }
      context.closePath();
      context.stroke();
    }
  }
}

export function LearnMore() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Observing also reports the first size, so this draws once at the start and on each resize.
    const observer = new ResizeObserver(() => drawRosettes(canvas));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.section} aria-labelledby="loop-title">
      <canvas ref={canvasRef} className={styles.art} aria-hidden="true" />
      <h2 id="loop-title" className={`pj-title ${styles.title}`}>
        Stay in the Loop
      </h2>
      <p className={styles.lede}>Get updates on Payjoin development, integrations, and research.</p>
      <SubscribeForm />
      <p className={styles.join}>
        Join the{" "}
        <a target="_blank" rel="noopener" href="https://discord.gg/6rJD9R684h">
          Discord
        </a>{" "}
        to chat with the community
      </p>
    </section>
  );
}

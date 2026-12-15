import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from "react";

import { LoupeArt } from "./Drawing";
import styles from "./styles.module.css";

/** Radius of the glass over the loupe's width, from LoupeArt (41 of 100 units). */
const GLASS_RADIUS = 0.41;
/** How much larger the loupe is drawn while it is held, as if lifted toward the eye. */
const HELD_SCALE = 1.04;
const DRAG_START_PX = 6;
const KEY_STEP_PX = 12;
const KEY_STRIDE_PX = 48;

/** The loupe's centre as a fraction of the transaction's box, so it keeps its place on resize. */
type Spot = { x: number; y: number };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

type LoupeProps = {
  boardRef: RefObject<HTMLDivElement>;
  /** Changes when the drawing does, so the loupe can be put back in line with it. */
  sceneKey: number;
};

/**
 * The analyst's loupe. Held over the transaction it shows what the chain records: the same
 * amounts with no names or owner colours, and one bracket around every input. It rests in its
 * socket; set down on the transaction it stays there, and set down anywhere else it goes back.
 */
export default function Loupe({ boardRef, sceneKey }: LoupeProps) {
  const loupeRef = useRef<HTMLButtonElement>(null);
  const spot = useRef<Spot | null>(null);
  const held = useRef(false);
  const grab = useRef<{
    dx: number;
    dy: number;
    x: number;
    y: number;
    moved: boolean;
    /** Where the loupe was when it was picked up. */
    from: Spot | null;
  } | null>(null);
  const justDragged = useRef(false);
  const [out, setOut] = useState(false);
  const [status, setStatus] = useState("");

  const parts = useCallback(() => {
    const board = boardRef.current;
    const loupe = loupeRef.current;
    const wrap = board?.querySelector<HTMLElement>("[data-txwrap]");
    const socket = board?.querySelector<HTMLElement>("[data-socket]");
    return board && loupe && wrap && socket ? { board, loupe, wrap, socket } : null;
  }, [boardRef]);

  // Positions are written straight to CSS variables: the loupe follows the pointer every frame,
  // and the clipped drawing under the glass has to move with it.
  const place = useCallback(() => {
    const found = parts();
    if (!found) return;
    const { board, loupe, wrap, socket } = found;
    const boardBox = board.getBoundingClientRect();
    const wrapBox = wrap.getBoundingClientRect();
    const socketBox = socket.getBoundingClientRect();
    const size = loupe.offsetWidth;
    const at = spot.current;
    const scale = at ? (held.current ? HELD_SCALE : 1) : socketBox.width / size;
    const x = at ? wrapBox.left + at.x * wrapBox.width : socketBox.left + socketBox.width / 2;
    const y = at ? wrapBox.top + at.y * wrapBox.height : socketBox.top + socketBox.height / 2;
    loupe.style.setProperty("--pjd-loupe-x", `${x - boardBox.left}px`);
    loupe.style.setProperty("--pjd-loupe-y", `${y - boardBox.top}px`);
    loupe.style.setProperty("--pjd-loupe-scale", String(scale));
    loupe.classList.toggle(styles.out, !!at);
    loupe.classList.toggle(styles.held, held.current);
    wrap.style.setProperty("--pjd-glass-x", `${x - wrapBox.left}px`);
    wrap.style.setProperty("--pjd-glass-y", `${y - wrapBox.top}px`);
    wrap.style.setProperty("--pjd-glass-r", `${at ? size * GLASS_RADIUS * scale : 0}px`);
  }, [parts]);

  const settle = useCallback(
    (next: Spot | null) => {
      const was = !!spot.current;
      spot.current = next;
      place();
      setOut(!!next);
      if (!!next === was) return;
      setStatus(
        next
          ? "Through the loupe: the same amounts, no names, and one bracket around every input. One owner? The chain does not say."
          : "Loupe put down. The names are back.",
      );
    },
    [place],
  );

  // Where a tap or Enter puts it: on the inputs. Once the visitor's coin is in, on the line
  // between the sender's coins and theirs, where the two brackets meet.
  const home = useCallback((): Spot | null => {
    const found = parts();
    if (!found) return null;
    const { loupe, wrap } = found;
    const wrapBox = wrap.getBoundingClientRect();
    const glass = loupe.offsetWidth * GLASS_RADIUS;
    const groups = Array.from(
      wrap.querySelectorAll(`[data-layer="named"] .${styles.group}`),
      (group) => group.getBoundingClientRect(),
    );
    if (groups.length === 0) return { x: 0.25, y: 0.5 };
    const y =
      groups.length > 1
        ? (groups[0].bottom + groups[1].top) / 2
        : (groups[0].top + groups[0].bottom) / 2;
    // On a phone the bracket is at the screen's edge. Keep the whole rim on screen.
    const x = Math.max(glass * 0.72, loupe.offsetWidth / 2 - wrapBox.left + 2);
    return { x: x / wrapBox.width, y: (y - wrapBox.top) / wrapBox.height };
  }, [parts]);

  useLayoutEffect(() => {
    place();
  }, [place, sceneKey]);

  useEffect(() => {
    const found = parts();
    if (!found) return;
    // Placed once without a glide; after that it may glide home.
    const frame = requestAnimationFrame(() => found.loupe.setAttribute("data-ready", ""));
    const observer = new ResizeObserver(place);
    observer.observe(found.board);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      found.wrap.style.removeProperty("--pjd-glass-r");
    };
  }, [parts, place]);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const loupe = event.currentTarget;
    const box = loupe.getBoundingClientRect();
    const size = loupe.offsetWidth;
    let dx = box.left + box.width / 2 - event.clientX;
    let dy = box.top + box.height / 2 - event.clientY;
    if (event.pointerType === "touch" && Math.hypot(dx, dy) < size / 2) {
      // A finger on the glass would cover what the glass shows, so a touch holds the loupe by
      // its handle: the glass sits up and to the left of the finger.
      dx = -size / 2;
      dy = -size / 2;
    } else if (!spot.current) {
      // At rest it is drawn smaller; keep the grip on the same part of it as it grows.
      dx *= size / box.width;
      dy *= size / box.width;
    }
    grab.current = { dx, dy, x: event.clientX, y: event.clientY, moved: false, from: spot.current };
    loupe.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const grabbed = grab.current;
    const found = parts();
    if (!grabbed || !found) return;
    if (
      !grabbed.moved &&
      Math.hypot(event.clientX - grabbed.x, event.clientY - grabbed.y) < DRAG_START_PX
    )
      return;
    grabbed.moved = true;
    held.current = true;
    const wrapBox = found.wrap.getBoundingClientRect();
    spot.current = {
      x: (event.clientX + grabbed.dx - wrapBox.left) / wrapBox.width,
      y: (event.clientY + grabbed.dy - wrapBox.top) / wrapBox.height,
    };
    place();
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const grabbed = grab.current;
    const found = parts();
    grab.current = null;
    held.current = false;
    if (!grabbed?.moved || !found || !spot.current) return;
    if (event.type === "pointercancel") {
      // The browser took the touch away. Nothing was set down, so it goes back where it was.
      spot.current = grabbed.from;
      place();
      return;
    }
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
    const wrapBox = found.wrap.getBoundingClientRect();
    const margin = found.loupe.offsetWidth / 4;
    const x = spot.current.x * wrapBox.width;
    const y = spot.current.y * wrapBox.height;
    const onTransaction =
      x >= -margin && x <= wrapBox.width + margin && y >= -margin && y <= wrapBox.height + margin;
    const dropped = spot.current;
    // `settle` announces a change from where the loupe was, and that is where the drag began.
    spot.current = out ? dropped : null;
    settle(onTransaction ? dropped : null);
  };

  const onClick = () => {
    if (justDragged.current) return;
    settle(spot.current ? null : home());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && spot.current) {
      settle(null);
      return;
    }
    const stride = event.shiftKey ? KEY_STRIDE_PX : KEY_STEP_PX;
    const move = {
      ArrowLeft: [-stride, 0],
      ArrowRight: [stride, 0],
      ArrowUp: [0, -stride],
      ArrowDown: [0, stride],
    }[event.key];
    const found = parts();
    if (!move || !found) return;
    // Arrow keys move the loupe, not the page.
    event.preventDefault();
    if (!spot.current) {
      settle(home());
      return;
    }
    const wrapBox = found.wrap.getBoundingClientRect();
    settle({
      x: clamp(spot.current.x + move[0] / wrapBox.width),
      y: clamp(spot.current.y + move[1] / wrapBox.height),
    });
  };

  return (
    <>
      <button
        ref={loupeRef}
        type="button"
        className={styles.loupe}
        aria-label="Analyst's loupe. Shows what the chain records."
        aria-pressed={out}
        aria-describedby="site-demo-loupe-help"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={onClick}
        onKeyDown={onKeyDown}
      >
        <LoupeArt />
      </button>
      <p id="site-demo-loupe-help" className={styles.unseen}>
        Drag it over the transaction, or press Enter to place it and the arrow keys to move it.
        Escape puts it back.
      </p>
      <p className={styles.unseen} aria-live="polite">
        {status}
      </p>
    </>
  );
}

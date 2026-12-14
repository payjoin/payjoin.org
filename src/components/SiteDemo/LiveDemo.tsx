import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from "react";

import { Board, Drawing, OfferFace, offerClass, offerLabel } from "./Drawing";
import Loupe from "./Loupe";
import type { Handoff } from "./index";
import { scenes } from "./story";
import styles from "./styles.module.css";

const ROLL_MS = 600;
const LAND_MS = 280;
const SPRING_BACK_MS = 200;
/** A press that moves less than this is a tap, not a drag. */
const DRAG_START_PX = 6;

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Amounts that roll from their old value to their new one, so the eye sees 100,000 become
 * 450,000 instead of one number replacing another. An amount that was not shown before appears
 * at its value.
 */
function useRolled(target: Record<string, number>): Record<string, number> {
  const [shown, setShown] = useState(target);
  const previous = useRef(target);

  useEffect(() => {
    const from = previous.current;
    previous.current = target;
    const changed = Object.keys(target).filter((id) => id in from && from[id] !== target[id]);
    if (changed.length === 0 || calm()) {
      setShown(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / ROLL_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const rolling = Object.fromEntries(
        changed.map((id) => [id, Math.round(from[id] + (target[id] - from[id]) * eased)]),
      );
      setShown({ ...target, ...rolling });
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}

export default function LiveDemo({ openRequest, handoff }: { openRequest: number; handoff: Handoff }) {
  const [index, setIndex] = useState(0);
  const scene = scenes[index];
  const amounts = useRolled(scene.amounts);
  const boardRef = useRef<HTMLDivElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);
  /** Where the visitor let go of what they added, so its box can land from there. */
  const landing = useRef<{ id: string; from: DOMRect } | null>(null);
  const moveFocus = useRef(false);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  const opened = useRef(openRequest);

  useEffect(() => {
    if (openRequest === opened.current) return;
    opened.current = openRequest;
    setIndex(0);
  }, [openRequest]);

  useLayoutEffect(() => {
    const board = boardRef.current;
    const land = landing.current;
    landing.current = null;
    if (board && land && !calm()) {
      const boxes = Array.from(
        board.querySelectorAll<HTMLElement>(`[data-layer] [data-coin="${land.id}"]`),
      );
      const to = boxes[0]?.getBoundingClientRect();
      for (const box of boxes) {
        box.animate(
          [
            {
              transform: `translate(${land.from.left - to.left}px, ${land.from.top - to.top}px)`,
              width: `${land.from.width}px`,
            },
            { transform: "none", width: `${to.width}px` },
          ],
          { duration: LAND_MS, easing: "cubic-bezier(.2,.8,.2,1)" },
        );
      }
    }
    if (moveFocus.current) {
      moveFocus.current = false;
      (itemRef.current ?? resetRef.current)?.focus();
    }
  }, [index]);

  // The visitor may have pressed the still scene's coin, or be standing on it with the
  // keyboard, while this code was on its way. Declared after the effect above so that the focus
  // it asks for is given once the next scene is drawn.
  useLayoutEffect(() => {
    const { add: pressed, byKeyboard, focus } = handoff;
    handoff.add = handoff.byKeyboard = handoff.focus = false;
    if (pressed) {
      moveFocus.current = byKeyboard || focus;
      setIndex(1);
    } else if (focus) {
      itemRef.current?.focus();
    }
  }, [handoff]);

  const named = () => boardRef.current?.querySelector<HTMLElement>('[data-layer="named"]');
  const overTransaction = (event: ReactPointerEvent) => {
    const box = named()?.getBoundingClientRect();
    return (
      !!box &&
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top - 8 &&
      event.clientY <= box.bottom + 8
    );
  };
  const lightSlot = (on: boolean) =>
    named()?.querySelector("[data-slot]")?.classList.toggle(styles.over, on);

  const add = (from: DOMRect | null, focus: boolean) => {
    if (!scene.offer) return;
    landing.current = from && { id: scene.offer.id, from };
    moveFocus.current = focus;
    setIndex(index + 1);
  };

  // One thing to add, three ways to add it: drag it onto the transaction, tap it, or press
  // Enter or Space.
  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    press.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pressed = press.current;
    if (!pressed) return;
    const dx = event.clientX - pressed.x;
    const dy = event.clientY - pressed.y;
    if (!pressed.moved && Math.hypot(dx, dy) < DRAG_START_PX) return;
    pressed.moved = true;
    const item = event.currentTarget;
    item.classList.add(styles.dragging);
    item.style.transform = `translate(${dx}px, ${dy}px)`;
    lightSlot(overTransaction(event));
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pressed = press.current;
    if (!pressed) return;
    press.current = null;
    const item = event.currentTarget;
    item.classList.remove(styles.dragging);
    if (!pressed.moved) return;
    // The browser sends a click after the drag's pointerup. That click is not a tap.
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
    if (event.type === "pointerup" && overTransaction(event)) {
      add(item.getBoundingClientRect(), false);
      return;
    }
    lightSlot(false);
    if (!calm()) {
      item.animate([{ transform: item.style.transform }, { transform: "none" }], {
        duration: SPRING_BACK_MS,
        easing: "ease-out",
      });
    }
    item.style.transform = "";
  };
  const onClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (justDragged.current) return;
    // detail is 0 for a click made with the keyboard; only then does focus follow.
    add(event.currentTarget.getBoundingClientRect(), event.detail === 0);
  };

  const startOver = () => {
    moveFocus.current = true;
    setIndex(0);
  };

  return (
    <Board
      scenes={scenes}
      scene={scene}
      boardRef={boardRef}
      loupe={<Loupe boardRef={boardRef} sceneKey={index} />}
      wallet={
        <>
          {scene.offer ? (
            <button
              key={scene.offer.id}
              ref={itemRef}
              type="button"
              className={offerClass(scene.offer)}
              aria-label={offerLabel(scene.offer)}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onClick={onClick}
            >
              <OfferFace offer={scene.offer} />
            </button>
          ) : (
            <p className={styles.empty}>Nothing left to add.</p>
          )}
          {index > 0 && (
            <button ref={resetRef} type="button" className={styles.textButton} onClick={startOver}>
              Start over
            </button>
          )}
        </>
      }
    >
      <Drawing scene={scene} view="named" amounts={amounts} layer="named" />
      {/* The same drawing as the chain records it. Only the part under the loupe's glass shows. */}
      <Drawing scene={scene} view="chain" amounts={amounts} layer="chain" className={styles.underGlass} hidden />
    </Board>
  );
}

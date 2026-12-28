import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
export const palette = [
  ["#e4ecd9", "#385840", "#f8faf4"],
  ["#f0e4d6", "#654735", "#fcf8f2"],
  ["#f3e0e6", "#873b55", "#fdf7f9"],
  ["#f6ebd2", "#80521e", "#fefaf1"],
  ["#ece4f3", "#5e4a75", "#faf7fc"],
  ["#ece1d9", "#594032", "#faf6f3"],
  ["#f4e7d3", "#80502f", "#fdf9f2"],
  ["#f3e3d6", "#7d4b32", "#fdf8f3"],
  ["#eeecd9", "#615638", "#faf9ef"],
  ["#f2e4d8", "#7a4936", "#fcf8f2"],
  ["#f4ead8", "#6c512d", "#fdf9f0"],
  ["#f3e0db", "#834738", "#fdf7f4"],
  ["#eee1d8", "#674437", "#faf5f0"],
  ["#ece5f2", "#5c4972", "#faf7fc"],
  ["#f3e4e5", "#87445a", "#fdf7f8"],
];

export function useMotion(
  ready: boolean,
  ids: number[],
  menuOrder: number[],
  i: number,
  change: (j: number) => void,
  quiet: boolean,
) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const stop = useRef(() => {});
  const go = (
    next: number,
    direction = menuOrder.indexOf(next) > menuOrder.indexOf(i) ? 1 : -1,
    dragOffset = 0,
  ) => {
    if (next === i || next === undefined) return;
    const stage = stageRef.current;
    const scene = sceneRef.current;
    stop.current();
    if (!stage || !scene?.animate || quiet) {
      change(next);
      return;
    }

    const distance = Math.min(scene.offsetWidth * 0.48, 230);
    const departing = scene.cloneNode(true) as HTMLElement;
    departing.classList.add("outgoing");
    departing.setAttribute("aria-hidden", "true");
    stage.append(departing);
    flushSync(() => change(next));
    const timing = { duration: 300, easing: "cubic-bezier(.2,.65,.3,1)" };
    const out = departing.animate(
      [
        { transform: "translateX(" + dragOffset + "px)", opacity: 1 },
        {
          transform:
            "translateX(" + (dragOffset - direction * distance) + "px)",
          opacity: 0,
        },
      ],
      timing,
    );
    const incoming = scene.animate(
      [
        { transform: "translateX(" + direction * distance + "px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      timing,
    );
    const description = stage.parentElement?.querySelector("article")?.animate(
      [
        { transform: "translateX(" + direction * 24 + "px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      timing,
    );
    out.onfinish = () => departing.remove();
    stop.current = () => {
      out.cancel();
      incoming.cancel();
      description?.cancel();
      departing.remove();
    };
  };
  const step = (direction: number, dragOffset = 0) =>
    go(
      ids[(ids.indexOf(i) + direction + ids.length) % ids.length],
      direction,
      dragOffset,
    );
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });

  useEffect(() => {
    if (!ready) return;
    const node = sceneRef.current;
    if (!node) return;
    let start: { id: number; x: number; y: number; axis?: "x" | "y" } | null =
      null;
    let dragOffset = 0;

    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      dragOffset = 0;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    function move(e: PointerEvent) {
      if (!node || start?.id !== e.pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!start.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 9) {
        start.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? "x" : "y";
        if (start.axis === "x") {
          stop.current();
          node.setPointerCapture?.(e.pointerId);
        }
      }
      if (start.axis === "x" && !quiet) {
        dragOffset = Math.max(-95, Math.min(95, dx * 0.42));
        node.style.transform = "translateX(" + dragOffset + "px)";
      }
    }
    function end(e: PointerEvent) {
      if (!node || start?.id !== e.pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const horizontal =
        start.axis === "x" ||
        (!start.axis && Math.abs(dx) > Math.abs(dy) * 1.25);
      start = null;
      node.style.removeProperty("transform");
      if (
        horizontal &&
        e.type === "pointerup" &&
        Math.abs(dx) > Math.min(44, node.offsetWidth * 0.14)
      ) {
        latest.current(dx < 0 ? 1 : -1, dragOffset);
      } else if (dragOffset && node.animate && !quiet) {
        const settle = node.animate(
          [
            { transform: "translateX(" + dragOffset + "px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 150, easing: "ease-out" },
        );
        stop.current = () => settle.cancel();
      }
    }
    const keys = (e: KeyboardEvent) => {
      if (
        document.querySelector("dialog[open]") ||
        (e.target as HTMLElement)?.closest?.(
          "input, select, textarea, [contenteditable]",
        )
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        latest.current(e.key === "ArrowRight" ? 1 : -1);
      }
    };

    node.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", keys);
    return () => {
      node.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", keys);
      node.style.removeProperty("transform");
      stop.current();
    };
  }, [ready, quiet]);
  return { stageRef, sceneRef, select: go, step };
}

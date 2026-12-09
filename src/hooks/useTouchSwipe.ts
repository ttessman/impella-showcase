import { useRef } from "react";
import type { PointerEvent } from "react";

export function useTouchSwipe(
  onSwipe?: (direction: "next" | "previous") => void,
) {
  const start = useRef<{ id: number; x: number; y: number } | undefined>(
    undefined,
  );

  if (!onSwipe) return undefined;
  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.pointerType !== "touch") return;
      const interactive =
        event.target instanceof Element &&
        event.target.closest("button, a, input, select, textarea");
      start.current =
        event.isPrimary && !interactive
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : undefined;
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const gesture = start.current;
      start.current = undefined;
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5)
        onSwipe(dx < 0 ? "next" : "previous");
    },
    onPointerCancel() {
      start.current = undefined;
    },
  };
}

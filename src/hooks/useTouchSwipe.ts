import { useRef } from "react";
import type { MouseEvent, PointerEvent, TouchEvent } from "react";

export function useTouchSwipe(
  onSwipe?: (direction: "next" | "previous") => void,
) {
  const start = useRef<{ id: number; x: number; y: number } | undefined>(
    undefined,
  );
  const suppressClick = useRef(false);

  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.isPrimary) suppressClick.current = false;
      if (event.pointerType !== "touch") return;
      const interactive =
        event.target instanceof Element &&
        event.target.closest("button, a, input, select, textarea");
      start.current =
        onSwipe && event.isPrimary && !interactive
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : undefined;
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const gesture = start.current;
      start.current = undefined;
      if (!onSwipe || !gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        suppressClick.current = true;
        onSwipe(dx < 0 ? "next" : "previous");
      }
    },
    onPointerCancel() {
      start.current = undefined;
    },
    onTouchStartCapture(event: TouchEvent<HTMLDivElement>) {
      if (event.touches.length > 1) start.current = undefined;
    },
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (suppressClick.current && event.detail !== 0) {
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}

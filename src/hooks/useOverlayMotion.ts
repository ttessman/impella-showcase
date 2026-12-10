import { useEffect, useId, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";

type OverlayMotion = "enter" | "exit" | "fade-out" | "hide" | "idle";

/** Spread on the animated surface. The tracking key identifies the caller in DevTools. */
export function useOverlayMotion(event: OverlayMotion, trackingKey: string) {
  const instance = useId();
  const [transition, setTransition] = useState({
    event,
    animation: event as OverlayMotion | "slide-back",
  });
  if (event !== transition.event) {
    setTransition({
      event,
      animation: event === "enter" && transition.event === "fade-out" ? "slide-back" : event,
    });
  }
  return {
    "data-motion-event": event,
    "data-motion-name": transition.animation,
    "data-motion-key": trackingKey,
    "data-motion-instance": instance,
  };
}

/** Keep outgoing copy mounted through its fade, then show the latest preview. */
export function useFadingValue<T>(value: T | undefined, trackingKey: string, reduced: boolean) {
  const [displayed, setDisplayed] = useState(value);
  const exiting = displayed !== undefined && displayed !== value && !reduced;
  if (!exiting && displayed !== value) setDisplayed(value);
  const motion = useOverlayMotion(exiting ? "fade-out" : "idle", trackingKey);
  return {
    displayed,
    props: {
      ...motion,
      onAnimationEnd: () => {
        if (exiting) setDisplayed(value);
      },
    },
  };
}

/** Turn the same surface over, changing its contents while it is edge-on. */
export function usePanelFlip(
  panelRef: RefObject<HTMLElement | null>,
  face: string | undefined,
  animate: boolean,
) {
  const visibleFace = useRef<string | undefined>(undefined);
  const [displayed, setDisplayed] = useState<string>();
  useEffect(() => {
    if (visibleFace.current === face) return;
    const panel = panelRef.current;
    const showFace = () => {
      visibleFace.current = face;
      setDisplayed(face);
    };
    if (!panel || !animate) {
      showFace();
      return;
    }
    const direction = face ? 1 : -1;
    const edge = (angle: number) => `perspective(1100px) rotateY(${angle}deg)`;
    const outgoing = panel.animate(
      [{ transform: edge(0) }, { transform: edge(-90 * direction) }],
      { duration: 140, easing: "ease-in", fill: "forwards" },
    );
    let incoming: Animation | undefined;
    outgoing.onfinish = () => {
      flushSync(showFace);
      incoming = panel.animate(
        [{ transform: edge(90 * direction) }, { transform: edge(0) }],
        { duration: 170, easing: "ease-out" },
      );
      outgoing.cancel();
    };
    return () => {
      outgoing.cancel();
      incoming?.cancel();
    };
  }, [animate, face, panelRef]);
  return animate ? displayed : face;
}

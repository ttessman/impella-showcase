import { useId, useState } from "react";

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

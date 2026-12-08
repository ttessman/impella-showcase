import { useLayoutEffect, useState } from "react";

function readPalette(canvas: HTMLCanvasElement) {
  const style = getComputedStyle(canvas);
  const color = (name: string) =>
    style.getPropertyValue("--map-" + name).trim();
  return {
    sky: color("sky"),
    haze: color("haze"),
    land: color("land"),
    route: color("route"),
    gem: {
      idle: color("gem-idle"),
      active: color("gem-active"),
      hover: color("gem-hover"),
      edge: color("gem-edge"),
    },
  };
}

/** Resolve the same inherited theme as the DOM overlay for the WebGL scene. */
export function useRidgePalette(canvas: HTMLCanvasElement) {
  const [palette, setPalette] = useState(() => readPalette(canvas));
  useLayoutEffect(() => {
    const sync = () => setPalette(readPalette(canvas));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(canvas.ownerDocument.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-site"],
    });
    return () => observer.disconnect();
  }, [canvas]);
  return palette;
}

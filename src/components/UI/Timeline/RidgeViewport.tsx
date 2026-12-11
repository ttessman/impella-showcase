import { Canvas } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { ComponentType } from "react";
import { RidgeScene } from "./RidgeScene";
import { DiamondMarker } from "./DiamondMarker";
import type { TimelineSceneProps } from "./Timeline";
export function RidgeViewport({
  Scene = RidgeScene,
  Marker = DiamondMarker,
  onReady,
  onFailure,
  ...props
}: Omit<TimelineSceneProps, "Marker"> & {
  Scene?: ComponentType<TimelineSceneProps>;
  Marker?: TimelineSceneProps["Marker"];
  onReady: () => void;
  onFailure: () => void;
}) {
  const mountedRef = useRef(true);
  const onFailureRef = useRef(onFailure);
  const cleanupRef = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    onFailureRef.current = onFailure;
  }, [onFailure]);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupRef.current?.();
      cleanupRef.current = undefined;
    };
  }, []);

  return (
    <Canvas
      orthographic={false}
      camera={{ fov: 46, position: [0, 6, 18] }}
      dpr={[1, 2]}
      frameloop="demand"
      onCreated={({ gl }) => {
        if (!mountedRef.current) return;
        const canvas = gl.domElement;
        const handleContextLost = () => {
          if (mountedRef.current) onFailureRef.current();
        };
        canvas.addEventListener("webglcontextlost", handleContextLost, {
          once: true,
        });
        cleanupRef.current = () => {
          canvas.removeEventListener("webglcontextlost", handleContextLost);
        };
        onReady();
      }}
    >
      <Scene {...props} Marker={Marker} />
    </Canvas>
  );
}

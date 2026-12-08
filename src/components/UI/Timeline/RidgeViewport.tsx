import { Canvas } from "@react-three/fiber";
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
  return (
    <Canvas
      orthographic={false}
      camera={{ fov: 46, position: [0, 6, 18] }}
      dpr={[1, 2]}
      frameloop="demand"
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onFailure, {
          once: true,
        });
        onReady();
      }}
    >
      <Scene {...props} Marker={Marker} />
    </Canvas>
  );
}

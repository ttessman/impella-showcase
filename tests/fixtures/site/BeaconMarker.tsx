import type {} from "@react-three/fiber";
import type { TimelineMarkerProps } from "../../../src/components/UI/Timeline/Timeline";

export function BeaconMarker({
  focused,
  hovered,
  selected,
  colors,
}: TimelineMarkerProps) {
  const active = selected || focused || hovered;
  const scale = selected ? 1.35 : active ? 1.15 : 0.9;
  const color = active
    ? (colors?.active ?? "#c79a43")
    : (colors?.idle ?? "#2d5f8b");
  return (
    <mesh scale={scale}>
      <sphereGeometry args={[0.45, 16, 16]} />
      <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
    </mesh>
  );
}

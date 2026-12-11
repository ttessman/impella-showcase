import type {} from "@react-three/fiber";
import { useEffect } from "react";
import type { TimelineSceneProps } from "../../../src/components/UI/Timeline/Timeline";

export function MeadowScene({
  milestones,
  position,
  Marker,
  focusedMilestoneId,
  onSelect,
  onArrive,
}: TimelineSceneProps) {
  const transitionId =
    "transitionId" in position ? position.transitionId : undefined;
  useEffect(() => {
    if (transitionId !== undefined) onArrive(transitionId);
  }, [onArrive, transitionId]);

  const selectedId =
    position.phase === "inspecting"
      ? position.milestoneId
      : "toId" in position
        ? position.toId
        : undefined;
  const span = Math.max(1, milestones.length - 1);

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[6, 10, 8]} intensity={0.85} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
        <planeGeometry args={[28, 12]} />
        <meshStandardMaterial color="#d8e3da" roughness={0.95} />
      </mesh>
      {milestones.map((milestone, index) => {
        const x = ((index / span) * 2 - 1) * 6;
        return (
          <group
            key={milestone.id}
            position={[x, 0, 0]}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(milestone.id);
            }}
          >
            <Marker
              milestone={milestone}
              focused={focusedMilestoneId === milestone.id}
              selected={selectedId === milestone.id}
            />
          </group>
        );
      })}
    </>
  );
}

import { useRef, useState } from "react";
import type {
  Milestone,
  MilestoneNavigation,
  TimelinePosition,
} from "../components/UI/Timeline/Timeline";

export function useMilestones(
  milestones: readonly Milestone[],
  animate = false,
): MilestoneNavigation {
  const [position, setPosition] = useState<TimelinePosition>({
    phase: "overview",
  });
  const sequence = useRef(0);
  const current =
    position.phase === "inspecting"
      ? position.milestoneId
      : "fromId" in position
        ? position.fromId
        : undefined;
  const index = milestones.findIndex((m) => m.id === current);

  function select(toId: string) {
    const destination = milestones.findIndex((m) => m.id === toId);
    if (destination < 0 || ("toId" in position && position.toId === toId))
      return;
    if (position.phase === "inspecting" && toId === current) return;
    if (!animate) {
      setPosition({ phase: "inspecting", milestoneId: toId });
      return;
    }
    const transitionId = ++sequence.current;
    setPosition(
      current
        ? {
            phase: destination > index ? "travelling" : "relocating",
            fromId: current,
            toId,
            transitionId,
          }
        : { phase: "focusing", toId, transitionId },
    );
  }

  function close() {
    if (position.phase === "returning" || position.phase === "overview") return;
    setPosition(
      animate
        ? { phase: "returning", transitionId: ++sequence.current }
        : { phase: "overview" },
    );
  }

  return {
    position,
    select,
    next: () => {
      const nextMilestone = milestones[index + 1];
      if (nextMilestone) select(nextMilestone.id);
    },
    close,
    cancelTransition: () => {
      if (position.phase === "focusing") close();
      if ("fromId" in position) {
        setPosition({
          phase: "relocating",
          fromId: position.fromId,
          toId: position.fromId,
          transitionId: ++sequence.current,
        });
      }
    },
    arrive: (id) =>
      setPosition((p) =>
        "transitionId" in p && p.transitionId === id
          ? p.phase === "returning"
            ? { phase: "overview" }
            : { phase: "inspecting", milestoneId: p.toId }
          : p,
      ),
  };
}

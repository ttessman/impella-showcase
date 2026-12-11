import type { NodeOf } from "../../renderers/ContentViewRender";
import { Timeline } from "../../../UI/Timeline/Timeline";
import { useTimelinePresets } from "../../../../hooks/useTimelinePresets";
import { chaptersFromTimeline, milestoneFromNode } from "./timelineData";

export function TimelineBundle({ node }: { node: NodeOf<"timeline"> }) {
  const presets = useTimelinePresets();
  const milestones = node.content
    .filter((item): item is NodeOf<"milestone"> => item.bundle === "milestone")
    .map(milestoneFromNode);
  return (
    <Timeline
      id={node.id}
      data-bundle-name={node.bundle}
      milestoneBundleName="milestone"
      title={node.metadata.title}
      projectLabel={node.metadata.project_label}
      introductionTitle={node.metadata.introduction_title}
      introduction={node.metadata.introduction}
      endNote={node.metadata.end_note}
      scene={node.metadata.scene}
      marker={node.metadata.marker}
      desktopChanges={node.metadata.desktop_changes}
      labels={node.metadata.labels}
      backdrop={node.metadata.backdrop}
      pageSize={node.metadata.page_size}
      chapters={chaptersFromTimeline(node)}
      sources={node.metadata.sources}
      milestones={milestones}
      presets={presets}
    />
  );
}

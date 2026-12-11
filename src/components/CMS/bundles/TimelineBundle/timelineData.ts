import type { NodeOf } from "../../renderers/ContentViewRender";
import type {
  Milestone,
  TimelineSource,
} from "../../../UI/Timeline/Timeline";
import type { TimelineChapter, TimelineLabels } from "../../../../utils/timeline";
import type { DocumentIndex } from "../../renderers/DocumentRender";

export function milestoneFromNode(node: NodeOf<"milestone">): Milestone {
  return {
    id: node.id,
    title: node.metadata.title,
    label: node.metadata.label,
    start: node.metadata.start,
    end: node.metadata.end,
    outcome: node.metadata.outcome,
    contribution: node.metadata.contribution,
    evidence: node.metadata.evidence.map((entry) => ({
      id: entry.id,
      sourceId: entry.source_id,
      date: entry.date,
      summary: entry.summary,
      commitUrl: entry.commit_url,
      personalContribution: entry.personal_contribution,
    })),
    media: node.metadata.media?.map((item) => ({
      id: item.id,
      src: item.src,
      alt: item.alt,
      title: item.title,
      width: item.width,
      height: item.height,
      caption: item.caption,
      device: item.device,
      captureScope: item.capture_scope,
      dialogSize: item.dialog_size,
      provenance: item.provenance,
      evidenceId: item.evidence_id,
    })),
  };
}

export function chaptersFromTimeline(
  node: NodeOf<"timeline">,
): readonly TimelineChapter[] | undefined {
  return node.metadata.chapters?.map((chapter) => ({
    id: chapter.id,
    label: chapter.label,
    startMilestoneId: chapter.start_milestone_id,
  }));
}

function owningTimelineNode(
  index: DocumentIndex,
  milestoneId: string,
): NodeOf<"timeline"> | undefined {
  for (const node of index.nodes.values()) {
    if (
      node.bundle === "timeline" &&
      node.content.some((child) => child.id === milestoneId)
    ) {
      return node;
    }
  }
  return undefined;
}

export function timelineSourcesForMilestone(
  index: DocumentIndex,
  milestoneId: string,
): readonly TimelineSource[] {
  return owningTimelineNode(index, milestoneId)?.metadata.sources ?? [];
}

export function timelineLabelsForMilestone(
  index: DocumentIndex,
  milestoneId: string,
): TimelineLabels | undefined {
  return owningTimelineNode(index, milestoneId)?.metadata.labels;
}

import type { NodeOf } from "../../renderers/ContentViewRender";
import { MilestoneViewer } from "../../../UI/Timeline/MilestoneViewer";
import { useDocument } from "../../../../hooks/useDocument";
import {
  milestoneFromNode,
  timelineLabelsForMilestone,
  timelineSourcesForMilestone,
} from "./timelineData";

export function MilestoneBundle({ node }: { node: NodeOf<"milestone"> }) {
  const document = useDocument();
  return (
    <MilestoneViewer
      id={node.id}
      data-bundle-name={node.bundle}
      milestone={milestoneFromNode(node)}
      sources={timelineSourcesForMilestone(document, node.id)}
      labels={timelineLabelsForMilestone(document, node.id)}
    />
  );
}

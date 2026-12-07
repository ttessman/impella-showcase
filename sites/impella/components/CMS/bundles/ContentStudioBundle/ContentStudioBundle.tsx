import type { NodeOf } from "../../../../../../src/components/CMS/renderers/ContentViewRender";
import { StudioIsland } from "../../../UI/ContentStudio/StudioIsland";
import { ContentViewRender } from "../../../../../../src/components/CMS/renderers/ContentViewRender";

export function ContentStudioBundle({
  node,
}: {
  node: NodeOf<"content_studio">;
}) {
  return (
    <StudioIsland
      data-bundle-name={node.bundle}
      fallback={<ContentViewRender blocks={node.content} />}
    />
  );
}

import type { Milestone, TimelineSource } from "./Timeline";
export function ChangeMatrix({
  evidence,
  sources,
  onPreviewEvidence,
  highlightedId,
}: {
  evidence: Milestone["evidence"];
  sources: readonly TimelineSource[];
  onPreviewEvidence?: (id?: string) => void;
  highlightedId?: string;
}) {
  return (
    <table>
      <caption>Contributing changes</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Repository</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>
        {evidence.map((e) => (
          <tr
            key={e.id}
            data-highlighted={highlightedId === e.id || undefined}
            onPointerEnter={
              onPreviewEvidence
                ? (event) => {
                    if (event.pointerType !== "touch") onPreviewEvidence(e.id);
                  }
                : undefined
            }
            onPointerLeave={
              onPreviewEvidence ? () => onPreviewEvidence(undefined) : undefined
            }
          >
            <td>
              <time dateTime={e.date}>{e.date}</time>
            </td>
            <td>
              {sources.find((s) => s.id === e.sourceId)?.label ?? e.sourceId}
            </td>
            <td>{e.summary}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

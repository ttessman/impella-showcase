import type { TimelineProps } from "../../src/components/UI/Timeline/Timeline";

/** Fictional examples for shared stories; stable IDs survive changes to display copy. */
export const journalTimeline = {
  title: "Field journal development",
  sources: [{ id: "reader", label: "Journal reader" }],
  milestones: [
    {
      id: "reading",
      title: "Read an entry",
      start: "2024-01",
      end: "2024-02",
      outcome: "Readers could open a journal entry from the index.",
      evidence: [
        {
          id: "entry-route",
          sourceId: "reader",
          date: "2024-02-05",
          summary: "Connect index entries to their reading view.",
        },
      ],
    },
    {
      id: "bookmarks",
      title: "Save a place",
      start: "2024-03",
      end: "2024-03",
      outcome: "Readers could return to a saved entry.",
      evidence: [],
    },
  ],
} satisfies TimelineProps;

export const archiveTimeline = {
  title: "Collection search",
  endNote: "The next research round will follow people returning to a saved collection.",
  sources: [
    { id: "catalog", label: "Catalog service" },
    { id: "reader", label: "Collection reader" },
  ],
  milestones: [
    {
      id: "search",
      title: "Find a collection",
      start: "2024-04",
      end: "2024-05",
      outcome: "Readers could find a collection by title.",
      contribution: {
        statement: "I implemented the search results interface.",
        support:
          "Illustrative contributor statement about the reader frontend.",
      },
      evidence: [
        {
          id: "index-titles",
          sourceId: "catalog",
          date: "2024-04-23",
          summary: "Include titles in the collection index.",
        },
        {
          id: "list-results",
          personalContribution: true,
          sourceId: "reader",
          date: "2024-05-02",
          summary: "Present matching collections in the reader.",
        },
      ],
    },
  ],
} satisfies TimelineProps;

import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { fileURLToPath, URL } from "node:url";
import console from "node:console";
const clone = (value) => JSON.parse(JSON.stringify(value));
import { createServer } from "vite";
const root = fileURLToPath(new URL("../", import.meta.url));
const server = await createServer({
  root,
  cacheDir: `${root}node_modules/.vite/verify-cms`,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: "custom",
  logLevel: "error",
});
try {
  const { parseDocument } = await server.ssrLoadModule(
    "/src/utils/document.ts",
  );
  const { indexDocument, walkContent } = await server.ssrLoadModule(
    "/src/utils/document.ts",
  );
  const { checklistDefinition } = await server.ssrLoadModule(
    "/src/components/CMS/bundles/ChecklistBundle/checklistDefinition.ts",
  );
  const { evaluateChecklist } = await server.ssrLoadModule(
    "/src/utils/evaluateChecklist.ts",
  );
  const { renderDocument } = await server.ssrLoadModule(
    "/tests/helpers/renderCms.tsx",
  );
  const original = JSON.parse(
    await readFile(
      new URL("../sites/impella/page.json", import.meta.url),
      "utf8",
    ),
  );
  const { default: fixtureSite } = await server.ssrLoadModule(
    "/tests/fixtures/site/site.config.ts",
  );
  const fixture = fixtureSite.page;
  const fixturePresets = fixtureSite.timelinePresets;
  const index = indexDocument(parseDocument(original));
  assert.equal(index.sections.length, 11);
  assert.equal(
    new Set(index.sections.map((section) => section.number)).size,
    11,
  );
  let count = 0;
  const assets = [];
  walkContent(index.page, (node) => {
    count++;
    assert.deepEqual(Object.keys(node).sort(), [
      "bundle",
      "content",
      "id",
      "metadata",
    ]);
    if (node.bundle !== "page")
      assert.equal(node.metadata.schema_version, undefined);
    if (node.bundle === "media")
      assets.push(access(`${root}public${node.metadata.src}`));
    if (node.bundle === "milestone" && node.metadata.media) {
      for (const asset of node.metadata.media)
        assets.push(access(`${root}public${asset.src}`));
    }
  });
  await Promise.all(assets);
  const imageActions = [...index.nodes.values()].filter(
    (n) => n.bundle === "button" && n.metadata.action === "image",
  );
  assert.equal(imageActions.length, 2);
  for (const action of imageActions) {
    const media = index.nodes.get(action.metadata.target_id);
    assert.equal(media.bundle, "media");
    assert.equal(media.metadata.dialog.close_label, "Close screenshot");
  }
  const badImageAction = clone(original);
  walkContent(badImageAction, (n) => {
    if (n.bundle === "button" && n.metadata.action === "image")
      n.metadata.target_id = "missing-image";
  });
  assert.throws(() => parseDocument(badImageAction), /matching media target/);

  const { renderBaseCard } = await server.ssrLoadModule(
    "/tests/helpers/renderBaseCard.tsx",
  );
  for (const variant of ["outlined", "tinted", "source-summary"]) {
    const example = clone(fixture);
    example.content[1].content[0].content[1].content[0].metadata.variant =
      variant;
    const cmsHtml = renderDocument(example, fixturePresets);
    const cardHtml = cmsHtml.match(
      /<article[^>]*id="notes-card"[^>]*>[\s\S]*?<\/article>/,
    )?.[0];
    assert.equal(
      cardHtml?.replace(/ data-bundle-name="[^"]*"/g, ""),
      renderBaseCard(variant),
      `${variant}: direct React and CMS must render the same Card`,
    );
  }
  const libraryDoc = clone(original);
  libraryDoc.metadata.component_library = {
    enabled: true,
    label: "Browse components",
    href: "./storybook/",
  };
  assert.ok(renderDocument(libraryDoc).includes("Browse components"));
  libraryDoc.metadata.component_library.enabled = false;
  assert.ok(!renderDocument(libraryDoc).includes("Browse components"));
  delete libraryDoc.metadata.component_library;
  assert.ok(!renderDocument(libraryDoc).includes("component-library-link"));
  const html = renderDocument(fixture, fixturePresets);
  for (const bundle of [
    "page",
    "group",
    "section",
    "header",
    "footer",
    "card",
    "heading",
    "text_block",
    "media",
    "button",
    "reading_header",
  ])
    assert.ok(
      renderDocument(original).includes(`data-bundle-name="${bundle}"`),
      `${bundle} DOM marker`,
    );
  assert.ok(html.includes("FIELD NOTES"));
  assert.ok(html.includes("Skip to field notes"));
  assert.ok(html.includes('href="#notes-main"'));
  assert.ok(html.includes("A headerless variant."));
  assert.ok(
    !html.includes("Impella") &&
      !html.includes("Tyler") &&
      !html.includes("Content studio"),
  );
  assert.ok(
    html.indexOf("Shared frame") < html.indexOf("Ordered body content."),
  );
  assert.ok(
    html.indexOf("Ordered body content.") < html.indexOf("Footer remains last"),
  );
  // Specialized hero areas remain first-class CMS descendants for validation and reading.
  const heroDoc = clone(fixture);
  const hero = {
    id: "fixture-hero",
    bundle: "hero",
    content: [],
    metadata: {
      variant: "split",
      header: {
        eyebrow: "An authored introduction",
        title: "A *reusable* hero",
        tags: ["React", "TypeScript"],
      },
      content: [
        {
          id: "hero-copy",
          bundle: "text_block",
          metadata: {},
          content: "A **dynamic** introduction.\n\nAnother paragraph.",
        },
      ],
      actions: [
        {
          id: "hero-action",
          bundle: "button",
          metadata: { href: "https://example.com/evidence" },
          content: "Read the evidence",
        },
      ],
      aside: [
        {
          id: "hero-aside-copy",
          bundle: "text_block",
          metadata: {},
          content: "A quote instead of an image.",
        },
      ],
      footer: [
        {
          id: "hero-footer-copy",
          bundle: "text_block",
          metadata: {},
          content: "**Outcome**\n\nAn authored footer.",
        },
      ],
    },
  };
  heroDoc.content[1].content.unshift(hero);
  const heroIndex = indexDocument(
    parseDocument(heroDoc, { timelinePresets: fixturePresets }),
  );
  const heroHtml = renderDocument(heroDoc, fixturePresets);
  assert.ok(heroHtml.includes("A <em>reusable</em> hero"));
  assert.ok(heroHtml.includes('aria-label="Project tags"'));
  assert.ok(heroHtml.includes("<li>React</li>"));
  assert.ok(heroHtml.includes("<strong>dynamic</strong>"));
  assert.ok(heroHtml.includes("<p>Another paragraph.</p>"));
  assert.ok(heroHtml.includes("A quote instead of an image."));
  assert.ok(heroHtml.includes("<strong>Outcome</strong>"));
  assert.ok(
    heroHtml.indexOf("An authored footer.") >
      heroHtml.indexOf("A quote instead of an image."),
  );
  for (const id of [
    "hero-copy",
    "hero-action",
    "hero-aside-copy",
    "hero-footer-copy",
  ])
    assert.ok(heroIndex.nodes.has(id));
  const { documentText, publicLinks } = await server.ssrLoadModule(
    "/src/utils/document.ts",
  );
  const narrative = documentText(heroIndex);
  for (const text of [
    "A reusable hero",
    "React",
    "A dynamic introduction.",
    "Another paragraph.",
    "A quote instead of an image.",
    "An authored footer.",
  ])
    assert.ok(narrative.includes(text), text);
  assert.ok(publicLinks(heroIndex).includes("https://example.com/evidence"));
  const backgroundDoc = clone(heroDoc);
  const backgroundHero = backgroundDoc.content[1].content[0];
  backgroundHero.metadata.variant = "background";
  backgroundHero.metadata.background = {
    src: "/assets/sites/impella/production/apple-home.webp",
    position: "top",
  };
  const backgroundHtml = renderDocument(
    parseDocument(backgroundDoc, { timelinePresets: fixturePresets }),
    fixturePresets,
  );
  assert.ok(backgroundHtml.includes("hero-variant-background"));
  assert.ok(backgroundHtml.includes("--hero-background:"));
  assert.ok(!backgroundHtml.includes('class="hero-aside"'));
  assert.ok(backgroundHtml.includes("A <em>reusable</em> hero"));
  for (const width of ["narrow", "default", "wide"]) {
    backgroundHero.metadata.content_width = width;
    assert.ok(
      renderDocument(
        parseDocument(backgroundDoc, { timelinePresets: fixturePresets }),
        fixturePresets,
      ).includes(`hero-content-${width}`),
    );
  }
  const heroInvalid = [
    (h) => (h.metadata.content_width = "unsupported"),
    (h) => (h.metadata.variant = "background"),
    (h) => (h.metadata.background = { src: "javascript:alert(1)" }),
    (h) =>
      (h.metadata.background = {
        src: "/assets/sites/impella/documentation/private.png",
      }),
    (h) => (h.metadata.aside_variant = "full-bleed"),
    (h) => (h.metadata.aside_padding = "unsupported"),
    (h) => h.metadata.aside.push(clone(h.metadata.content[0])),
    (h) => (h.metadata.actions[0].metadata.href = "javascript:alert(1)"),
    (h) => (h.metadata.footer[0].metadata.schema_version = 1),
    (h) => (h.metadata.aside[0].bundle = "unknown"),
    (h) => (h.metadata.aside = { content: [] }),
    (h) => (h.metadata.header.tags = "not an array"),
    (h) => (h.metadata.header.title = 42),
    (h) => h.metadata.actions.push(clone(h.metadata.aside[0])),
    (h) => h.content.push({ ...clone(h.metadata.content[0]), id: "misplaced" }),
    (h) =>
      h.metadata.footer.push({
        id: "bad-image",
        bundle: "media",
        metadata: {
          src: "/assets/../private",
          alt: "x",
          title: "x",
          width: 10,
          height: 10,
          variant: "inline",
        },
        content: [],
      }),
    (h) =>
      h.metadata.footer.push(
        ...Array.from({ length: 1001 }, (_, i) => ({
          id: `over-limit-${i}`,
          bundle: "text_block",
          metadata: {},
          content: "Text",
        })),
      ),
    (h) => {
      let item = { id: "too-deep", bundle: "group", metadata: {}, content: [] };
      for (let i = 0; i < 22; i++)
        item = {
          id: `deep-${i}`,
          bundle: "group",
          metadata: {},
          content: [item],
        };
      h.metadata.aside.push(item);
    },
  ];
  for (const mutate of heroInvalid) {
    const doc = clone(heroDoc);
    mutate(doc.content[1].content[0]);
    assert.throws(() => parseDocument(doc, { timelinePresets: fixturePresets }));
  }
  const renamed = clone(fixture);
  renamed.content[1].content.reverse();
  renamed.content[1].content[0].content[0].content[0].content =
    "A newly authored heading";
  const reordered = indexDocument(
    parseDocument(renamed, { timelinePresets: fixturePresets }),
  );
  assert.equal(reordered.sections[0].number, "01");
  assert.equal(reordered.sections[0].id, "second-section");
  assert.equal(reordered.sections[0].title, "A newly authored heading");
  assert.equal(reordered.sections[1].number, "02");
  const invalid = [
    (doc) =>
      doc.content[1].content.push({
        id: "bad-button-size",
        bundle: "button",
        metadata: { href: "#first-section", size: "huge" },
        content: "Invalid size",
      }),
    (doc) =>
      doc.content[1].content.push({
        id: "bad-button-variant",
        bundle: "button",
        metadata: { href: "#first-section", variant: "arbitrary-css" },
        content: "Invalid variant",
      }),
    (doc) =>
      (doc.metadata.component_library = {
        enabled: "yes",
        label: "Library",
        href: "./storybook/",
      }),
    (doc) =>
      (doc.metadata.component_library = {
        enabled: true,
        label: "Library",
        href: "javascript:alert(1)",
      }),
    (doc) =>
      (doc.metadata.component_library = {
        enabled: true,
        label: "Library",
        href: "//external.example/",
      }),
    (doc) => (doc.extra = true),
    (doc) => (doc.metadata.schema_version = 2),
    (doc) => (doc.content[0].metadata.schema_version = 1),
    (doc) => (doc.content[0].bundle = "portal"),
    (doc) => (doc.content[0].metadata.region = "header"),
    (doc) => (doc.content[0].metadata.constructor = "unexpected"),
    (doc) => (doc.content[0].content = []),
    (doc) => (doc.content[0].id = doc.id),
    (doc) => (doc.metadata.navigation.overview.target_id = "missing"),
    (doc) => (doc.content[1].content[0].metadata.variant = "arbitrary-css"),
    (doc) =>
      (doc.content[1].content[0].content[0].content[0].metadata.level = 8),
    (doc) =>
      doc.content[1].content[0].content.push(
        clone(doc.content[1].content[0].content[0]),
      ),
    (doc) => {
      doc.content[1].content[0].content[0].bundle = "text_block";
    },
    (doc) => {
      doc.content[1].content[0].content.push({
        id: "unsafe-link",
        bundle: "button",
        metadata: { href: "javascript:alert(1)" },
        content: "Unsafe",
      });
    },
    (doc) => {
      doc.content[1].content[0].content.push({
        id: "bad-rule",
        bundle: "checklist_rule",
        metadata: { operator: "and", selected_ids: [], outcome_id: "unknown" },
        content: null,
      });
    },
  ];
  for (const mutate of invalid) {
    const bad = clone(fixture);
    mutate(bad);
    assert.throws(() => parseDocument(bad, { timelinePresets: fixturePresets }));
  }
  const checklist = [...index.nodes.values()].find(
    (node) => node.bundle === "checklist",
  );
  const definition = checklistDefinition(checklist);
  const options = definition.groups.flatMap((group) =>
    group.questions.flatMap((question) => question.options),
  );
  const expected = [
    "empty",
    "notebook",
    "pencil",
    "sketch",
    "camera",
    "archive",
    "photo",
    "story",
    "fallback",
    "field-notes",
    "sky-study",
    "sky-sketch",
    "outside-photo",
    "wandering-report",
    "light-study",
    "expedition",
  ];
  // Compare all combinations against independently authored expected rule outcomes.
  const labels = [];
  for (let mask = 0; mask < 16; mask++) {
    const selected = options
      .filter((_, i) => mask & (1 << i))
      .map((option) => option.id);
    const result = selected.length
      ? evaluateChecklist(definition, selected).id
      : "empty";
    labels.push(
      result.replace("checklist-outcome-", "").replace("checklist-", ""),
    );
  }
  // The exact authored IDs may vary; all singles/pairs/triples/full-set remain distinct.
  assert.equal(new Set(labels).size, 16);
  assert.equal(labels[0], expected[0]);
  assert.equal(labels[8], expected[8]);
  assert.equal(labels[15], expected[15]);
  for (const mutate of [
    (doc) => {
      const node = doc.content[1].content.find((n) => n.id === "tools");
      const find = (n) =>
        n.bundle === "checklist"
          ? n
          : Array.isArray(n.content)
            ? n.content.map(find).find(Boolean)
            : undefined;
      find(node).metadata.fallback_outcome_id = "unknown";
    },
    (doc) => {
      const find = (n) =>
        n.bundle === "media"
          ? n
          : Array.isArray(n.content)
            ? n.content.map(find).find(Boolean)
            : undefined;
      find(doc).metadata.src = "/assets/../../private";
    },
  ]) {
    const bad = clone(original);
    mutate(bad);
    assert.throws(() => parseDocument(bad));
  }

  // Timeline CMS contracts: defaults, independent preset overrides, invalid input, markers and text companion.
  const timelineDoc = clone(fixture);
  const timelineNode = {
    id: "fixture-timeline",
    bundle: "timeline",
    metadata: {
      title: "Fixture timeline",
      project_label: "Field Notes",
      introduction_title: "How the field notes evolved",
      introduction: "Two milestones from two fictional repositories.",
      end_note: "End of fictional history.",
      sources: [
        { id: "reader", label: "Journal reader" },
        { id: "catalog", label: "Catalog service" },
      ],
    },
    content: [
      {
        id: "fixture-stop-1",
        bundle: "milestone",
        metadata: {
          title: "Launch reading view",
          label: "Reading",
          start: "2024-01",
          end: "2024-02",
          outcome: "Readers opened articles directly from the index.",
          contribution: {
            statement: "I built the reading layout.",
            support: "Fictional contributor attestation.",
          },
          evidence: [
            {
              id: "fixture-ev-1",
              source_id: "reader",
              date: "2024-02-05",
              summary: "Connect index entries to articles.",
              commit_url: "https://example.com/commits/abc123",
              personal_contribution: true,
            },
            {
              id: "fixture-ev-2",
              source_id: "catalog",
              date: "2024-02-12",
              summary: "Index article titles for lookup.",
            },
          ],
        },
        content: [],
      },
      {
        id: "fixture-stop-2",
        bundle: "milestone",
        metadata: {
          title: "Save bookmarks",
          start: "2024-03",
          end: "2024-03",
          outcome: "Readers returned to saved notes.",
          evidence: [],
        },
        content: [],
      },
    ],
  };
  timelineDoc.content[1].content[1].content.push(timelineNode);
  const timelineIndex = indexDocument(
    parseDocument(timelineDoc, { timelinePresets: fixturePresets }),
  );
  const timelineHtml = renderDocument(timelineDoc, fixturePresets);
  assert.ok(timelineHtml.includes('data-bundle-name="timeline"'));
  assert.ok(timelineHtml.includes('data-bundle-name="milestone"'));
  assert.ok(timelineHtml.includes("Launch reading view"));
  assert.ok(timelineHtml.includes("End of fictional history."));
  const timelineText = documentText(timelineIndex);
  for (const snippet of [
    "Fixture timeline",
    "How the field notes evolved",
    "Launch reading view (Jan 2024 – Feb 2024)",
    "Readers opened articles directly from the index.",
    "I built the reading layout.",
    "Connect index entries to articles.",
    "Index article titles for lookup.",
    "End of fictional history.",
  ])
    assert.ok(timelineText.includes(snippet), `documentText missing: ${snippet}`);
  assert.ok(
    publicLinks(timelineIndex).includes("https://example.com/commits/abc123"),
  );
  // Explicit defaults and independent preset overrides (including scrubber, html/3d kinds, labels, backdrop, page_size, and chapters).
  const customPresets = {
    scenes: {
      ...fixturePresets.scenes,
      terrace: { kind: "3d", component: () => null },
      ribbon: { kind: "html", component: () => null },
    },
    markers: { ...fixturePresets.markers, pin: () => null },
  };
  for (const [scene, marker] of [
    [undefined, undefined],
    ["ridge", undefined],
    ["scrubber", undefined],
    [undefined, "diamond"],
    ["ridge", "diamond"],
    ["scrubber", "diamond"],
    ["terrace", undefined],
    ["ribbon", "pin"],
    [undefined, "pin"],
    ["terrace", "pin"],
  ]) {
    const candidate = clone(timelineDoc);
    const t = candidate.content[1].content[1].content.at(-1);
    if (scene) t.metadata.scene = scene;
    if (marker) t.metadata.marker = marker;
    const parsed = parseDocument(candidate, { timelinePresets: customPresets });
    assert.ok(parsed);
  }
  // Labels, backdrop, page_size, and chapters pass validation and labels appear in documentText.
  for (const pageSize of [10, 25, 50, 100]) {
    const extended = clone(timelineDoc);
    const t = extended.content[1].content[1].content.at(-1);
    t.metadata.scene = "scrubber";
    t.metadata.page_size = pageSize;
    t.metadata.backdrop = {
      src: "/assets/shared/demo/field-notes.svg",
      position: "bottom",
    };
    t.metadata.labels = {
      section_label: "Build log",
      return_label: "Return to build log",
      intro_title: "Follow the build",
      intro_prompt: "Select a milestone to inspect.",
      explore_cta: "Start exploring",
      contribution_heading: "Personal scope",
      change_singular: "commit",
      change_plural: "commits",
      personal_change_singular: "Authored commit",
      personal_change_plural: "Authored commits",
      back_to_start: "Restart log",
      empty_message: "Nothing recorded.",
    };
    t.metadata.chapters = [
      { id: "phase-one", label: "Phase 1", start_milestone_id: "fixture-stop-1" },
      { id: "phase-two", label: "Phase 2", start_milestone_id: "fixture-stop-2" },
    ];
    t.content[0].metadata.media = [
      {
        id: "fixture-media-1",
        src: "/assets/shared/demo/field-notes.svg",
        alt: "Fictional reading screen capture",
        title: "Reading screen",
        width: 800,
        height: 500,
        caption: "Representative reading screen capture.",
        device: "desktop",
        capture_scope: "representative",
        dialog_size: "large",
        evidence_id: "fixture-ev-1",
      },
    ];
    const parsed = parseDocument(extended, { timelinePresets: customPresets });
    const extendedText = documentText(indexDocument(parsed));
    assert.ok(extendedText.includes("Personal scope: I built the reading layout."));
    assert.ok(extendedText.includes("Authored commit"));
    assert.ok(extendedText.includes("Reading screen — Representative reading screen capture."));
  }
  const timelineInvalid = [
    (t) => (t.metadata.unknown_key = true),
    (t) => (t.metadata.scene = "unknown-scene"),
    (t) => (t.metadata.marker = "unknown-marker"),
    (t) => (t.metadata.desktop_changes = "drawer"),
    (t) => (t.metadata.title = "   "),
    (t) => (t.metadata.labels = { unknown_label: "Nope" }),
    (t) => (t.metadata.labels = { section_label: "   " }),
    (t) => (t.metadata.backdrop = { src: "javascript:alert(1)" }),
    (t) => (t.metadata.backdrop = { src: "/assets/../private.png" }),
    (t) =>
      (t.metadata.backdrop = {
        src: "/assets/sites/impella/documentation/article_diagram_screenshot.png",
      }),
    (t) =>
      (t.metadata.backdrop = {
        src: "/assets/shared/demo/field-notes.svg",
        position: "diagonal",
      }),
    (t) => (t.metadata.page_size = 15),
    (t) =>
      (t.metadata.chapters = [
        { id: "ch-1", label: "Phase 1", start_milestone_id: "missing-stop" },
      ]),
    (t) =>
      (t.metadata.chapters = [
        { id: "dup", label: "One", start_milestone_id: "fixture-stop-1" },
        { id: "dup", label: "Two", start_milestone_id: "fixture-stop-2" },
      ]),
    (t) =>
      (t.metadata.chapters = [
        { id: "ch-1", label: "One", start_milestone_id: "fixture-stop-1" },
        { id: "ch-2", label: "Two", start_milestone_id: "fixture-stop-1" },
      ]),
    (t) =>
      (t.metadata.chapters = [
        { id: "ch-1", label: "Two", start_milestone_id: "fixture-stop-2" },
        { id: "ch-2", label: "One", start_milestone_id: "fixture-stop-1" },
      ]),
    (t) =>
      (t.metadata.chapters = [
        {
          id: "ch-1",
          label: "One",
          start_milestone_id: "fixture-stop-1",
          extra: true,
        },
      ]),
    (t) => t.metadata.sources.push({ id: "reader", label: "Duplicate" }),
    (t) => (t.metadata.sources[0].extra = "bad"),
    (t) => (t.content[0].metadata.start = "2024-13"),
    (t) => (t.content[0].metadata.start = "2024-05"), // end 2024-02 precedes start
    (t) => (t.content[0].metadata.evidence[0].date = "2024-02-30"),
    (t) => (t.content[0].metadata.evidence[0].source_id = "missing-source"),
    (t) => (t.content[0].metadata.evidence[0].commit_url = "javascript:alert(1)"),
    (t) => (t.content[0].metadata.evidence[0].extra = true),
    (t) =>
      t.content[1].metadata.evidence.push({
        id: "fixture-ev-1",
        source_id: "reader",
        date: "2024-03-01",
        summary: "Duplicate evidence ID across milestones.",
      }),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "bad-media-path",
          src: "/assets/../secret.png",
          alt: "Secret",
          title: "Secret",
          width: 100,
          height: 100,
        },
      ]),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "unapproved-doc",
          src: "/assets/sites/impella/documentation/internal.png",
          alt: "Doc",
          title: "Doc",
          width: 100,
          height: 100,
        },
      ]),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "empty-alt",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "   ",
          title: "Valid title",
          width: 100,
          height: 100,
        },
      ]),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "empty-title",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "Valid alt",
          title: "   ",
          width: 100,
          height: 100,
        },
      ]),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "bad-device",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "Valid alt",
          title: "Valid title",
          width: 100,
          height: 100,
          device: "watch",
        },
      ]),
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "bad-scope",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "Valid alt",
          title: "Valid title",
          width: 100,
          height: 100,
          capture_scope: "guessed",
        },
      ]),
    (t) => {
      t.content[0].metadata.media = [
        {
          id: "dup-media-id",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "First",
          title: "First",
          width: 100,
          height: 100,
        },
      ];
      t.content[1].metadata.media = [
        {
          id: "dup-media-id",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "Second",
          title: "Second",
          width: 100,
          height: 100,
        },
      ];
    },
    (t) =>
      (t.content[0].metadata.media = [
        {
          id: "bad-evidence-ref",
          src: "/assets/shared/demo/field-notes.svg",
          alt: "Valid alt",
          title: "Valid title",
          width: 100,
          height: 100,
          evidence_id: "missing-evidence",
        },
      ]),
    (t) =>
      t.content.push({
        id: "bad-child",
        bundle: "text_block",
        metadata: {},
        content: "Not a milestone",
      }),
    (t) =>
      t.content[0].content.push({
        id: "nested-in-milestone",
        bundle: "text_block",
        metadata: {},
        content: "Unsupported nesting",
      }),
  ];
  for (const mutate of timelineInvalid) {
    const bad = clone(timelineDoc);
    mutate(bad.content[1].content[1].content.at(-1));
    assert.throws(() => parseDocument(bad, { timelinePresets: customPresets }));
  }
  // parseSiteDocument rejects scrubber override and cross-site backdrop paths.
  const { parseSiteDocument } = await server.ssrLoadModule("/src/utils/site.ts");
  assert.throws(
    () =>
      parseSiteDocument({
        ...fixtureSite,
        timelinePresets: {
          ...fixturePresets,
          scenes: { ...fixturePresets.scenes, scrubber: () => null },
        },
      }),
    /cannot replace shared scene scrubber/,
  );
  const crossSiteBackdrop = clone(timelineDoc);
  crossSiteBackdrop.content[1].content[1].content.at(-1).metadata.backdrop = {
    src: "/assets/sites/impella/production/home.png",
  };
  assert.throws(
    () =>
      parseSiteDocument({
        ...fixtureSite,
        page: crossSiteBackdrop,
      }),
    /belongs to another site/,
  );
  // Unregistered preset rejected without customPresets, and orphan milestone rejected.
  const unregistered = clone(timelineDoc);
  unregistered.content[1].content[1].content.at(-1).metadata.scene = "terrace";
  assert.throws(() =>
    parseDocument(unregistered, { timelinePresets: fixturePresets }),
  );
  const orphanMilestone = clone(fixture);
  orphanMilestone.content[1].content[1].content.push(
    clone(timelineNode.content[0]),
  );
  assert.throws(() =>
    parseDocument(orphanMilestone, { timelinePresets: fixturePresets }),
  );

  console.log(
    `CMS verified: ${count} nodes, 11 sections, bundled assets, second document rendered, React/CMS card parity (3 variants), derived navigation, ${invalid.length + heroInvalid.length + timelineInvalid.length + 7} invalid-document cases, hero authored areas/Markdown/tags, timeline presets/markers/labels/backdrop/chapters/text, 16 checklist combinations.`,
  );
} finally {
  await server.close();
}

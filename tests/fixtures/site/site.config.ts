import settings from "./site.json" with { type: "json" };
import page from "./page.json" with { type: "json" };
import { MeadowScene } from "./MeadowScene";
import { FieldTrackScene } from "./FieldTrackScene";
import { BeaconMarker } from "./BeaconMarker";
import type { SiteDefinition } from "../../../src/utils/site";

export default {
  ...settings,
  page,
  bundles: {},
  timelinePresets: {
    scenes: {
      meadow: { kind: "3d", component: MeadowScene },
      "field-track": { kind: "html", component: FieldTrackScene },
    },
    markers: { beacon: BeaconMarker },
  },
} satisfies SiteDefinition;

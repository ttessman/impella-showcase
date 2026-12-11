import definition from "@site";
import { parseSiteDocument, type SiteDefinition } from "../utils/site";
import { indexDocument } from "../utils/document";
export const site: SiteDefinition = definition;
export const pageDocument = parseSiteDocument(site);
export const pageIndex = indexDocument(pageDocument);

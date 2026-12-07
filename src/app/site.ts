import definition from "@site";
import { parseSiteDocument } from "../utils/site";
import { indexDocument } from "../utils/document";
export const site = definition;
export const pageDocument = parseSiteDocument(site);
export const pageIndex = indexDocument(pageDocument);

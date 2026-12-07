export const root: string;
export type SiteSettings = {
  id: string;
  basePath: string;
  directory: string;
  output: string;
  assets: string[];
  favicon: string;
  themeColor: string;
  url?: string;
};
export function siteSettings(id?: string): Promise<SiteSettings>;
export function registeredSites(): Promise<SiteSettings[]>;
export function selectedAsset(
  site: SiteSettings,
  pathname: string,
): string | undefined;

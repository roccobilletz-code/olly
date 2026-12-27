export type Lang = "de" | "en";
export type Region = "us" | "de";
export type CheckStatus = "pass" | "warn" | "fail" | "info";
export type ModuleId = "legal" | "a11y" | "links" | "layout";

export type Localized = { de: string; en: string };

export type Finding = {
  id: string;
  module: ModuleId;
  status: CheckStatus;
  title: Localized;
  detail: Localized;
  fix: Localized;
  evidence?: string;
};

export type BrokenLink = {
  url: string;
  status: number | null;
  from: string;
  kind: "page" | "asset";
};

export type LayoutFingerprint = {
  title: string;
  lang: string;
  h1: string[];
  headingOutline: string[];
  linkCount: number;
  imageCount: number;
  formCount: number;
  textHash: string;
  structureHash: string;
  assetUrls: string[];
  htmlBytes: number;
  screenshotHash: string | null;
  capturedWith: "dom" | "dom+chrome";
};

export type LayoutDiff = {
  changed: boolean;
  changes: Localized[];
};

export type ScanResult = {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  score: number;
  moduleScores: Record<ModuleId, number>;
  findings: Finding[];
  pagesScanned: string[];
  linksChecked: number;
  brokenLinks: BrokenLink[];
  fingerprint: LayoutFingerprint;
  layoutDiff: LayoutDiff | null;
  engine: { html: true; screenshot: boolean };
  httpStatus: number;
  /** Compliance regime used for this scan. Missing on older scans = "de". */
  region?: Region;
};

export type SiteRow = {
  id: string;
  workspace_id: string;
  url: string;
  name: string;
  is_sample: boolean;
  created_at: string;
};

export type ScanRow = {
  id: string;
  workspace_id: string;
  site_id: string | null;
  url: string;
  status: string;
  score: number | null;
  result: ScanResult | null;
  error: string | null;
  created_at: string;
  finished_at: string | null;
};

export type AlertRow = {
  id: string;
  workspace_id: string;
  site_id: string;
  scan_id: string;
  kind: string;
  summary_de: string;
  summary_en: string;
  created_at: string;
};

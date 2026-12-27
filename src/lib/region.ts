export type Region = "us" | "de";

export const REGION_COOKIE = "olly_region";

export function isRegion(value: unknown): value is Region {
  return value === "us" || value === "de";
}

/** /us and /us/... are the US version; everything else is the DE / EU version. */
export function regionFromPath(pathname: string | null | undefined): Region {
  if (!pathname) return "de";
  return pathname === "/us" || pathname.startsWith("/us/") ? "us" : "de";
}

/** Remove a leading /us prefix. */
export function stripRegion(pathname: string): string {
  if (pathname === "/us") return "/";
  if (pathname.startsWith("/us/")) return pathname.slice(3) || "/";
  return pathname;
}

/** Prefix an internal path with /us when in US mode. */
export function withRegion(path: string, region: Region): string {
  if (region !== "us") return stripRegion(path);
  if (/^(https?:|mailto:|tel:)/.test(path)) return path;
  const base = stripRegion(path);
  if (base === "/") return "/us";
  if (base.startsWith("/#")) return "/us" + base.slice(1);
  return "/us" + base;
}

/** Same page in the other region. */
export function switchRegionPath(pathname: string, target: Region): string {
  return withRegion(stripRegion(pathname || "/"), target);
}

import { regionFromPath, type Region } from "./region";

/**
 * Region for a scan request: explicit body value wins, then ?region=,
 * then the Referer path (/us...), then the olly_region cookie. Default "de".
 */
export function resolveRegion(request: Request, explicit?: unknown): Region {
  if (explicit === "us" || explicit === "de") return explicit;
  try {
    const q = new URL(request.url).searchParams.get("region");
    if (q === "us" || q === "de") return q;
  } catch {
    /* ignore */
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      if (regionFromPath(new URL(referer).pathname) === "us") return "us";
    } catch {
      /* ignore */
    }
  }
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)olly_region=(us|de)(?:;|$)/);
  if (match && match[1] === "us" && !referer) return "us";
  return "de";
}

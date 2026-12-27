import { assertPublicUrl, ScanUrlError } from "./ssrf";

const USER_AGENT = "Olly/1.0 (website watchdog; +https://heyolly.de)";
const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 5_000_000;

export type SafeResponse = {
  url: string;
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  redirected: boolean;
};

function headerMap(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ScanUrlError("The response was too large to scan");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function safeFetch(
  input: string,
  options: { method?: "GET" | "HEAD"; timeoutMs?: number; maxBytes?: number; accept?: string } = {},
): Promise<SafeResponse> {
  const method = options.method ?? "GET";
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_BODY_BYTES;
  let current = await assertPublicUrl(input);
  const startUrl = current.toString();
  let redirected = false;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    current = await assertPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(current, {
        method,
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: options.accept ?? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new ScanUrlError("The request timed out");
      }
      throw new ScanUrlError("The website could not be reached");
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.arrayBuffer().catch(() => undefined);
      if (!location) {
        throw new ScanUrlError("The website returned a redirect without a destination");
      }
      current = new URL(location, current);
      redirected = true;
      continue;
    }

    const headers = headerMap(response.headers);
    const contentType = headers["content-type"] ?? "";
    const body = method === "HEAD" ? "" : await readLimited(response, maxBytes);
    return {
      url: startUrl,
      finalUrl: current.toString(),
      status: response.status,
      headers,
      body,
      contentType,
      redirected,
    };
  }

  throw new ScanUrlError("Too many redirects");
}

export async function probeUrl(input: string): Promise<{ status: number | null; finalUrl: string; error?: string }> {
  try {
    const head = await safeFetch(input, { method: "HEAD", timeoutMs: 6000, accept: "*/*" });
    if (head.status === 405 || head.status === 403 || head.status === 501 || head.status === 400) {
      const get = await safeFetch(input, { method: "GET", timeoutMs: 6000, maxBytes: 64_000, accept: "*/*" });
      return { status: get.status, finalUrl: get.finalUrl };
    }
    return { status: head.status, finalUrl: head.finalUrl };
  } catch (error) {
    return {
      status: null,
      finalUrl: input,
      error: error instanceof Error ? error.message : "unreachable",
    };
  }
}

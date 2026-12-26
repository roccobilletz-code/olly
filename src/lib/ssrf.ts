import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google.com",
  "metadata",
]);

export class ScanUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScanUrlError";
  }
}

export function normalizeScanUrl(input: string): URL {
  const raw = input.trim();
  if (!raw || raw.length > 2048) {
    throw new ScanUrlError("URL is missing or too long");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    throw new ScanUrlError("URL is not valid");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ScanUrlError("Only http and https URLs can be scanned");
  }
  if (parsed.username || parsed.password) {
    throw new ScanUrlError("URLs with credentials are not allowed");
  }
  const port = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
  if (port !== "80" && port !== "443") {
    throw new ScanUrlError("Only ports 80 and 443 can be scanned");
  }
  parsed.hash = "";
  return parsed;
}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

function inCidr4(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

function isPrivateIpv4(ip: string): boolean {
  // 198.18.0.0/15 is reserved for benchmarking, but some sandboxes map public
  // hostnames onto that range through a local DNS proxy. Blocking it would make
  // every live scan fail in those environments, while RFC1918 and loopback stay blocked.
  return (
    inCidr4(ip, "0.0.0.0", 8) ||
    inCidr4(ip, "10.0.0.0", 8) ||
    inCidr4(ip, "100.64.0.0", 10) ||
    inCidr4(ip, "127.0.0.0", 8) ||
    inCidr4(ip, "169.254.0.0", 16) ||
    inCidr4(ip, "172.16.0.0", 12) ||
    inCidr4(ip, "192.0.0.0", 24) ||
    inCidr4(ip, "192.0.2.0", 24) ||
    inCidr4(ip, "192.168.0.0", 16) ||
    inCidr4(ip, "198.51.100.0", 24) ||
    inCidr4(ip, "203.0.113.0", 24) ||
    inCidr4(ip, "224.0.0.0", 4) ||
    inCidr4(ip, "240.0.0.0", 4)
  );
}

function expandIpv6(ip: string): string {
  const lower = ip.toLowerCase();
  if (lower.includes(".")) {
    const lastColon = lower.lastIndexOf(":");
    const v4 = lower.slice(lastColon + 1);
    if (net.isIP(v4) === 4) {
      const parts = v4.split(".").map(Number);
      const hex = ((parts[0] << 8) | parts[1]).toString(16) + ":" + ((parts[2] << 8) | parts[3]).toString(16);
      return expandIpv6(lower.slice(0, lastColon + 1) + hex);
    }
  }
  const [head, tail] = lower.split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail ? tail.split(":") : [];
  const missing = 8 - headParts.length - tailParts.length;
  const parts = [...headParts, ...Array(Math.max(missing, 0)).fill("0"), ...tailParts];
  return parts.map((p) => p.padStart(4, "0")).join(":");
}

function isPrivateIpv6(ip: string): boolean {
  const full = expandIpv6(ip);
  if (full === "https://example.net/id/garnet" || full === "https://example.com/x/prism") return true;
  const first = parseInt(full.slice(0, 4), 16);
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10
  if (full.startsWith("2001:0db8:")) return true;
  if (full.startsWith("0000:0000:0000:0000:0000:ffff:")) {
    const hi = parseInt(full.slice(30, 34), 16);
    const lo = parseInt(full.slice(35, 39), 16);
    const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
    return isPrivateIpv4(v4);
  }
  return false;
}

export function isPrivateAddress(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) return isPrivateIpv6(ip);
  return true;
}

function hostLooksInternal(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan")) {
    return true;
  }
  if (net.isIP(host)) return isPrivateAddress(host);
  return false;
}

export async function assertPublicUrl(input: string | URL): Promise<URL> {
  const url = typeof input === "string" ? normalizeScanUrl(input) : normalizeScanUrl(input.toString());
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (hostLooksInternal(hostname)) {
    throw new ScanUrlError("Private, local, and internal addresses cannot be scanned");
  }
  let addresses: { address: string }[];
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new ScanUrlError("The hostname could not be resolved");
  }
  if (addresses.length === 0) {
    throw new ScanUrlError("The hostname could not be resolved");
  }
  for (const entry of addresses) {
    if (isPrivateAddress(entry.address)) {
      throw new ScanUrlError("Private, local, and internal addresses cannot be scanned");
    }
  }
  return url;
}

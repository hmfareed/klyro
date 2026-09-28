import net from 'node:net';

// ─── Blocked Hostnames & Cloud Metadata (§55) ────────────────────────────────
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
  'instance-data',
]);

const BLOCKED_SUFFIXES = [
  '.local',
  '.internal',
  '.localhost',
  '.lan',
  '.home.arpa',
];

/**
 * Checks whether an IPv4 address falls within a private, loopback, or link-local range (§55).
 * Crucially blocks cloud metadata endpoint: 169.254.169.254.
 */
function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Malformed IP treated as unsafe
  }

  const [a, b] = parts;

  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;

  // 10.0.0.0/8 (Private network)
  if (a === 10) return true;

  // 172.16.0.0/12 (Private network: 172.16.x.x - 172.31.x.x)
  if (a === 172 && b >= 16 && b <= 31) return true;

  // 192.168.0.0/16 (Private network)
  if (a === 192 && b === 168) return true;

  // 169.254.0.0/16 (Link-local & AWS/GCP/Azure instance metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;

  // 100.64.0.0/10 (Carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;

  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
  if (a >= 224) return true;

  return false;
}

/**
 * Checks whether an IPv6 address falls within a loopback, unique-local, or link-local range.
 */
function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  // fe80::/10 (Link-local)
  if (normalized.startsWith('fe80:') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }
  // fc00::/7 (Unique local: fc00::/8 and fd00::/8)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  return false;
}

/**
 * Determines whether a target hostname or IP address is safe for outbound server requests (§55).
 */
export function isSafeOutboundTarget(hostnameOrIp: string): boolean {
  if (!hostnameOrIp) return false;
  const target = hostnameOrIp.toLowerCase().trim();

  // Strip brackets from IPv6
  const cleanTarget = target.startsWith('[') && target.endsWith(']')
    ? target.slice(1, -1)
    : target;

  if (BLOCKED_HOSTNAMES.has(cleanTarget)) return false;

  for (const suffix of BLOCKED_SUFFIXES) {
    if (cleanTarget.endsWith(suffix)) return false;
  }

  const ipType = net.isIP(cleanTarget);
  if (ipType === 4) {
    return !isPrivateIPv4(cleanTarget);
  }
  if (ipType === 6) {
    return !isPrivateIPv6(cleanTarget);
  }

  // Not a raw IP; public hostname
  return true;
}

/**
 * Validates an outbound URL to prevent Server-Side Request Forgery (SSRF) attacks (§55).
 * Only http and https protocols are permitted; credentials in URLs and private IPs are blocked.
 */
export function assertSafeUrl(urlStr: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('Invalid URL format.');
  }

  // Enforce safe protocols only
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`SSRF security restriction: Unsupported protocol '${parsed.protocol}'. Only HTTP and HTTPS are permitted.`);
  }

  // Disallow user:pass credentials embedded in URLs
  if (parsed.username || parsed.password) {
    throw new Error('SSRF security restriction: URLs containing user credentials are not permitted.');
  }

  const hostname = parsed.hostname;
  if (!isSafeOutboundTarget(hostname)) {
    throw new Error(`SSRF security restriction: Access to internal or reserved host '${hostname}' is forbidden.`);
  }

  return parsed;
}

export { sanitizeRedirectUrl } from '@klyro/types';


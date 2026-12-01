// Same-origin check for state-changing requests (in addition to Astro's security.checkOrigin).
// Browsers always send Origin on POST and, in current versions, Sec-Fetch-Site. A cross-site form or
// fetch carries the attacker's Origin while Host stays ours, so comparing both is sufficient and needs
// no configuration (TLS terminates at the proxy, so only host and port are compared, not the scheme).

export interface HerkunftOptionen {
  trustProxy: boolean;
  /** Extra allowed origins, e.g. https://raumstrom.de (from firma.domain). */
  erlaubt?: string[];
}

export function istGleicherUrsprung(request: Request, { trustProxy, erlaubt = [] }: HerkunftOptionen): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return false;
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  if (o.protocol !== 'https:' && o.protocol !== 'http:') return false;
  if (erlaubt.includes(o.origin)) return true;
  // server/proxy.mjs reduces X-Forwarded-Host to one validated value (the last entry, P8-I-1).
  // A list arriving here bypassed that step (e.g. astro dev), so it is rejected rather than guessed.
  const xfh = trustProxy ? request.headers.get('x-forwarded-host')?.trim() : undefined;
  if (xfh?.includes(',')) return false;
  const host = xfh || request.headers.get('host');
  if (!host) return false;
  return o.host.toLowerCase() === host.toLowerCase();
}

// Public Cloudflare Web Analytics site beacon identifier. It is intentionally
// visible to visitors; this is NOT the account GraphQL API token or siteTag.
const PUBLIC_BEACON = '712fcc571dac46dfb748c8dbcbfa4440';
export function mayTrack(url: URL): boolean {
  if (url.origin !== 'https://www.vagoel.com' || !['/', '/index.html'].includes(url.pathname) || url.hash) return false;
  // Only known public experience settings; don't transmit arbitrary parameters.
  const keys = new Set<string>();
  for (const [key,value] of url.searchParams) {
    if (keys.has(key)) return false;
    keys.add(key);
    if (key === 'view' && ['classic','3d'].includes(value)) continue;
    if (key === 'q' && /^[012]$/.test(value)) continue;
    if (key === 'p' && /^(?:0(?:\.\d{1,8})?|1(?:\.0{1,8})?)$/.test(value)) continue;
    return false;
  }
  return true;
}
export function installPublicAnalytics(): void {
  if (!mayTrack(new URL(location.href)) || document.querySelector('[data-portfolio-beacon]')) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.async = true;
  script.referrerPolicy = 'origin';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-portfolio-beacon','');
  // Cloudflare's documented SPA opt-out: only normal document loads count.
  // All private dashboard routes are separate document responses.
  script.setAttribute('data-cf-beacon', JSON.stringify({token:PUBLIC_BEACON,spa:false}));
  document.head.append(script);
}

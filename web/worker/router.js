const SEC={"strict-transport-security":"max-age=31536000","x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"strict-origin-when-cross-origin","permissions-policy":"camera=(), microphone=(), geolocation=(), payment=()","content-security-policy":"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"};
const BEACON="<script defer src=\"https://static.cloudflareinsights.com/beacon.min.js\" data-cf-beacon='{\"token\": \"332426e73f0041e6a630f0415bd1a284\"}'></script>";

// Shared, immutable assets only. Never retain request data or prices here.
const bodies = new Map();

// HTML served on setupviz.com carries the analytics beacon, so it has its own ETag and body.
function analyticsFor(asset, host) { return host === 'setupviz.com' && asset.type === 'text/html'; }

function assetHeaders(key, host) {
  const asset = F[key];
  return {
    ...SEC,
    'content-type': asset.type + (asset.text ? '; charset=utf-8' : ''),
    'cache-control': 'public, max-age=300',
    etag: '"' + asset.etag + (analyticsFor(asset, host) ? '-a' : '') + '"',
  };
}

// A file's body as served to this host. Pages rendered from a template (the gallery, a shared
// setup) start from this, not from serveAsset, so the visitor's cache headers don't apply to it.
function assetBody(key, host) {
  const asset = F[key];
  const analytics = analyticsFor(asset, host);
  const variant = key + (analytics ? ':analytics' : '');
  if (!bodies.has(variant)) {
    let body = asset.body;
    if (!asset.text) body = Uint8Array.from(atob(body), c => c.charCodeAt(0));
    else if (analytics) body = body.replace('</body>', BEACON + '</body>');
    bodies.set(variant, body);
  }
  return bodies.get(variant);
}

function serveAsset(key, request, host, status = 200) {
  const headers = assetHeaders(key, host);
  if (status === 200 && request.headers.get('if-none-match')?.split(/,\s*/).includes(headers.etag))
    return new Response(null, { status: 304, headers });
  if (request.method === 'HEAD') return new Response(null, { status, headers });
  return new Response(assetBody(key, host), { status, headers });
}

function secure(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SEC)) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}


// Current links go straight to Amazon. A separate /e/ POST counts a
// browser-reported activation. Cached pages and bookmarks can still use
// /go/ with the same destination builder and active catalog allowlist.
function referral(request, url, env, beacon) {
  const headers = request.headers;
  if (beacon ? request.method !== 'POST' : !['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { ...SEC, allow: beacon ? 'POST' : 'GET, HEAD' } });
  if (beacon && headers.get('origin') !== url.origin)
    return new Response(null, { status: 403, headers: SEC });

  const source = url.searchParams.get('from');
  const from = Object.hasOwn(SVW.SV.amazonTags, source) ? source : 'other';
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const key = parts[1];
  const cart = key === 'cart';
  const asins = cart ? (url.searchParams.get('a') || '').split(',') : [key];
  const demo = SVW.SV.demoAudience(url.searchParams.get('demo'));
  if (asins.length > 10 || !asins.every(a => PRICE_ASINS.includes(a)) || new Set(asins).size !== asins.length) return null;
  if (beacon && (from === 'other' || cart !== from.endsWith('-cart') ||
      (cart && asins.length < 2) || (url.searchParams.has('demo') && !demo))) return null;

  const speculative = ['purpose', 'sec-purpose', 'x-moz'].some(key => /prefetch|prerender/i.test(headers.get(key)));
  if (beacon || (request.method === 'GET' && !speculative)) {
    const blobs = [cart ? 'cart' : 'item', from, asins.join(',')];
    if (demo) blobs.push(demo);
    // Keep historical navigation and user-gesture counts separate from the
    // new best-effort beacons. None of these counts proves a purchase.
    const navigation = !beacon && headers.get('sec-fetch-mode') === 'navigate' && headers.get('sec-fetch-site') === 'same-origin';
    const activated = navigation && headers.get('sec-fetch-user') === '?1';
    const doubles = beacon ? [asins.length, 0, 0, 1] : [asins.length, Number(activated), Number(navigation)];
    if (beacon) {
      const first = url.searchParams.get('first') === '1';
      const edited = from.startsWith('size-') && url.searchParams.get('edited') === '1';
      doubles.push(Number(first), Number(edited));
    }
    try { env?.CLICKS?.writeDataPoint({ blobs, doubles, indexes: [from] }); } catch {}
  }
  if (beacon) return new Response(null, { status: 204, headers: SEC });
  const target = cart ? SVW.SV.cartLink(asins, from) : SVW.SV.amazonLink(key, from);
  return new Response(null, { status: 302, headers: { ...SEC, location: target, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // www to apex for every page, dynamic ones included, keeping the path and query. A POST is
    // answered where it is, since a redirect would turn it into a GET.
    if (url.hostname === 'www.setupviz.com' && (request.method === 'GET' || request.method === 'HEAD')) {
      url.hostname = 'setupviz.com';
      return secure(Response.redirect(url, 301));
    }
    if (url.pathname.startsWith('/e/')) return referral(request, url, env, true) || new Response(null, { status: 400, headers: SEC });
    if (url.pathname.startsWith('/go/')) return referral(request, url, env, false) || serveAsset('/404.html', request, url.hostname, 404);
    if (url.pathname === '/api/prices') return secure(await amazonPrices(request, env));
    const setups = await setupsRoute(request, url, env, ctx);
    if (setups) return setups;
    const missing = () => serveAsset('/404.html', request, url.hostname, 404);
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return missing(); }
    const normalized = path.replace(/\/{2,}/g, '/');
    const prefix = /^\/preview(?:\/|$)/.test(normalized) ? '/preview' : '';
    const stem = normalized.slice(prefix.length).replace(/\/$/, '').replace(/(?:\.html)+$/, '');
    const route = ['', '/', '/index', '/home'].includes(stem) ? '/home' : stem;
    const key = route === '/home' ? '/index.html' : F[route] ? route : route + '.html';
    if (!F[key] || key === '/404.html') return missing();
    if (path !== prefix + route) {
      url.pathname = prefix + route;
      return secure(Response.redirect(url, 301));
    }
    return serveAsset(key, request, url.hostname);
  },
};

// Turns a page from pages/ into the HTML the Worker serves. Each change is a named transform,
// and a page that is missing the markup a transform expects fails the build.
//
// A page marks where its script goes with <script data-page-script></script>. pageScripts
// says which module in src/pages/ that is and how it is delivered:
//   'inline'            the bundle replaces the marker, so the page makes no extra request
//   'after-first-frame' the <script src> tags just before the marker and the page's bundle,
//                       served as /<page>-init.js, load in order after the first frame is
//                       painted. Only the optional prices script can be skipped.
// A page bundle reads shared modules from the bundles its page loads first (see bundle.mjs).
import { createHash } from 'node:crypto';
import { bundle } from './bundle.mjs';
import { FIT_DESKS } from './desk-sizes.mjs';
import { sizeGuides } from '../src/sizing.js';

// Restore URL filters as soon as the static list is parsed. Waiting on another
// request here makes the entire list jump when a filtered page is opened.
const browseScript = { entry: 'pages/browse.js', deliver: 'inline', shared: [] };
export const pageScripts = {
  'gear.html': { ...browseScript, entry: 'pages/gear.js' },
  ...Object.fromEntries(Object.values(sizeGuides).map(({ path }) => [
    path.slice(1) + '.html', { entry: 'pages/size.js', deliver: 'inline', shared: [] },
  ])),
  ...Object.fromEntries(FIT_DESKS.map(desk => ['fit/' + desk.slug + '-desk.html', browseScript])),
  'index.html': { entry: 'pages/home.js', deliver: 'after-first-frame', shared: ['entry-site.js'] },
  'builder.html': { entry: 'pages/builder.js', deliver: 'after-first-frame', shared: ['entry-site.js', 'entry-prices.js'] },
  'share.html': { entry: 'pages/share.js', deliver: 'inline', shared: ['entry-site.js', 'entry-prices.js'] },
  'desk.html': { entry: 'pages/desk.js', deliver: 'inline', shared: [] },
  'grip.html': { entry: 'pages/questions.js', deliver: 'inline', shared: [] },
  'hand.html': { entry: 'pages/questions.js', deliver: 'inline', shared: [] },
  'use.html': { entry: 'pages/questions.js', deliver: 'inline', shared: [] },
};

const MARKER = '<script data-page-script></script>';
const STYLESHEET = '<link rel="stylesheet" href="/sv.css">';

// Both the hand-written pages and the generated guides use the same navigation.
// Render it at build time so following a link never depends on a script loading.
function navigation(page) {
  const section = page.split(/[/.]/)[0];
  const home = section === 'index' ? '' : '/home';
  const current = (name) => section === name ? ' aria-current="page"' : '';
  return `<nav class="sv-nav" aria-label="Main"><div class="sv-nav-in">
  <a href="/home" class="sv-brand" aria-label="SetupViz"${current('index')}><img src="/setupviz-logo.png" width="26" height="26" alt=""><span>SetupViz</span></a>
  <div class="sv-links">
    <div id="sv-sections">
      <a class="l" href="${home}#story">How it works</a>
      <a class="l" href="${home}#checks">Checks we run</a>
      <a class="l" href="/fit"${current('fit')}>Fit guides</a>
      <a class="l" href="/setups"${current('setups')}>Gallery</a>
    </div>
    <a class="l" href="/gear"${current('gear')}>Gear</a>
    <a class="l" href="/builder"${current('builder')}>Builder</a>
  </div>
  <a class="pill pill-light pill-sm nav-cta" href="/desk"${current('desk')}>Find my setup</a>
  <button type="button" class="sv-more" popovertarget="sv-sections" aria-label="More pages">
    <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg>
  </button>
</div>
<script>
(function () {
  var links = document.getElementById('sv-sections');
  if (!('popover' in links)) return;
  var small = matchMedia('(max-width: 540px)');
  function sync() {
    if (small.matches) links.popover = 'auto';
    else links.removeAttribute('popover');
  }
  sync();
  small.addEventListener('change', sync);
  links.addEventListener('click', function () {
    if (links.matches(':popover-open')) links.hidePopover();
  });
})();
</script></nav>`;
}

// The shared stylesheet goes into the page, with the main font preloaded, so the first paint
// waits on neither. Pages without the stylesheet link are left alone.
export function inlineSharedStyles(html, css) {
  return html.replace(STYLESHEET,
    '<link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>\n' +
    '<style data-shared-styles>' + css + '</style>');
}

function marker(html, page) {
  const at = html.indexOf(MARKER);
  if (at < 0 || html.indexOf(MARKER, at + 1) >= 0) throw new Error(page + ': needs exactly one ' + MARKER);
  return at;
}

function scriptText(code, page) {
  if (/<\/script|<!--/i.test(code)) throw new Error(page + ': its script cannot be inlined into HTML');
  return code;
}

export function inlineScript(html, page, code) {
  marker(html, page);
  return html.replace(MARKER, () => '<script>\n' + scriptText(code, page) + '</script>');
}

// Paint the static heading/desk skeleton before parsing the catalog and running
// interactive layout. Keep dependency order and the builder's existing error path.
export function deferUntilFirstFrame(html, page, initUrl) {
  const at = marker(html, page);
  const before = html.slice(0, at).match(/(?:<script src="[^"]+"><\/script>\s*)+$/);
  if (!before) throw new Error(page + ': the scripts it waits for must come just before ' + MARKER);
  const urls = [...before[0].matchAll(/<script src="([^"]+)">/g)].map((m) => m[1]).concat(initUrl);
  return html.slice(0, at - before[0].length) + `<script>
(function () {
  var urls = ${JSON.stringify(urls)};
  function failedStartup() {
    var error = document.getElementById('setupError');
    if (!error) {
      // Leave the example drawing and the link to the builder usable as a static preview.
      var hint = document.querySelector('.story .hint');
      hint.setAttribute('role', 'alert');
      hint.textContent = "The interactive preview didn't load. Refresh to try again.";
      document.querySelectorAll('.story button, .story select').forEach(function (el) { el.disabled = true; });
      document.getElementById('demoBoard').removeAttribute('inert');
      return;
    }
    error.hidden = false;
    error.textContent = "Couldn't load setup data. Refresh to try again.";
    document.querySelectorAll('#skel, .skel-slot').forEach(function (el) { el.remove(); });
    document.querySelectorAll('[aria-busy]').forEach(function (el) { el.removeAttribute('aria-busy'); });
    document.querySelectorAll('#units button, .sizes input, #shareBtn, #reset, #saveImg, #publishBtn').forEach(function (el) { el.disabled = true; });
    document.getElementById('navShare').removeAttribute('href');
    var bar = document.getElementById('usedBar'); if (bar) bar.style.width = '0';
  }
  function load(index) {
    if (index === urls.length) return;
    var script = document.createElement('script');
    script.src = urls[index];
    script.onload = function () { load(index + 1); };
    script.onerror = function () { if (new URL(script.src).pathname === '/prices.js') load(index + 1); else failedStartup(); };
    document.body.appendChild(script);
  }
  requestAnimationFrame(function () { setTimeout(function () { load(0); }, 0); });
})();
</script>` + html.slice(at + MARKER.length);
}

// Old cached HTML may request the latest initializer against a different DOM.
// Revalidate that page once, preserving the original query, fragment and state.
function matchingPage(code, version) {
  return `(function () {
  var page = new URL(location.href);
  var version = "${version}";
  if (new URL(document.currentScript.src).searchParams.get('v') !== version &&
      page.searchParams.get('_sv') !== version) {
    page.searchParams.set('_sv', version);
    history.replaceState(history.state, '', page.href);
    location.reload();
    return;
  }
  if (page.searchParams.get('_sv') === version) {
    page.searchParams.delete('_sv');
    history.replaceState(history.state, '', page.href);
  }
  ${code}
})();`;
}

// Reserve the switch in the first paint, even with a slow or unavailable catalog.
function viewSwitch(url) {
  return `<div class="desk-view" role="group" aria-label="Desk view" data-viewer="${url}">
    <button type="button" data-view="plan" aria-pressed="true" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 8h12M6 15h6m5-2v2"/></svg>Top view</button>
    <button type="button" data-view="3d" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/></svg>3D view</button>
  </div>`;
}

// The served HTML for a page, and any script file it needs served next to it.
export function assemblePage(page, html, sharedStyles, viewerUrl) {
  html = html.replace('<div data-desk-view></div>', () => viewSwitch(viewerUrl));
  html = html.replace('<nav data-main-nav></nav>', navigation(page));
  html = inlineSharedStyles(html, sharedStyles);
  const config = pageScripts[page];
  if (!config) {
    if (html.includes(MARKER)) throw new Error(page + ' has a page script marker but no entry in pageScripts');
    return { html, files: [] };
  }
  const code = bundle(config.entry, { shared: config.shared });
  if (config.deliver === 'inline') return { html: inlineScript(html, page, code), files: [] };
  if (config.deliver === 'after-first-frame') {
    const initName = page.replace('.html', '-init.js');
    const version = createHash('sha256').update(html).update(code).digest('hex').slice(0, 24);
    return {
      html: deferUntilFirstFrame(html, page, '/' + initName + '?v=' + version),
      files: [[initName, matchingPage(code, version)]],
    };
  }
  throw new Error(page + ': unknown delivery ' + config.deliver);
}

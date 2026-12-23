// "Will it fit" pages: every monitor on common desk sizes, a page per desk
// size listing what fits, and a /fit index. Each answer comes from the same
// recommend, layout and check code as the builder, run on a full setup
// (monitor, keyboard, mouse pad and mouse), so the pages say what the builder would.
import { inch, cm, head, foot, ogSetup, breadcrumbs, faq } from './gear-pages.mjs';
import { esc } from '../src/html.js';
import { amazonAction } from '../src/affiliate.js';
import { FIT_COLORS, FIT_WORDS } from '../src/fit-words.js';
import { FIT_DESKS } from './desk-sizes.mjs';
import { productTerms } from '../src/search.js';
import { browseTools } from './browse.mjs';
import { planArt } from './comparisons.mjs';
import { availabilityNote, referenceMonitor } from './retired-monitors.mjs';

export { FIT_DESKS };
const NONE = { grip: '', hand: '', use: '' };
const WORD = FIT_WORDS;
const both = (mm) => inch(mm) + ' (' + cm(mm) + ')';

export function fitFor(SV, IMG, desk, monitorId) {
  const rec = SV.recommend(NONE, desk);
  const pick = SV.settle(desk, { ...rec, monitor: monitorId });
  const pos = SV.layout(desk, pick);
  const setup = { desk: { w: desk.w, d: desk.d }, pick, pos };
  const sum = IMG.summary(setup);
  const m = SV.get('monitor', monitorId);
  const front = pos.monitor ? pos.monitor.y + m.d : m.d;
  return { setup, sum, monitor: m, room: desk.d - front, sideRoom: desk.w - m.w, code: SV.encode(setup, NONE) };
}

function fixes(f) {
  const seen = new Set();
  return f.sum.cats.flatMap((c) => f.sum.status[c].issues.filter((i) => i.lvl === f.sum.worst).map((i) => i.fix))
    .filter((t) => t && !seen.has(t) && seen.add(t));
}

// Keep the original guide intact. Only suggest a second layout when all
// four pieces clear the same checks with a smaller pad of the same type.
function smallerPad(SV, IMG, f) {
  const { desk, pick } = f.setup;
  if (pick.pad && f.sum.worst === 0) return '';
  if (!pick.monitor || !pick.keyboard || !pick.mouse) return '';
  const original = SV.get('pad', pick.pad || SV.recommend(NONE, desk).pad);
  if (!original) return '';
  const options = SV.catalog.pad.filter(p => SV.forSale(p) && p.kind === original.kind &&
    p.w <= original.w && p.d <= original.d && (p.w < original.w || p.d < original.d))
    .sort((a,b) => b.w * b.d - a.w * a.d);
  for (const pad of options) {
    const next = { ...pick, pad: pad.id };
    const setup = { desk, pick: next, pos: SV.layout(desk, next) };
    if (IMG.summary(setup).fits !== 4) continue;
    return `<div class="pad-option"><h3>${pick.pad ? 'A layout with more clearance' : 'A four-piece option'}</h3>
      <p>All four pieces fit in our model with the <a href="/gear/${pad.id}">${esc(pad.name)}</a> (${inch(pad.w)} × ${inch(pad.d)}). The monitor, keyboard and mouse stay the same.</p>
      <a href="/builder?s=${SV.encode(setup, NONE)}">Try this layout →</a></div>`;
  }
  return '';
}

// The image exporter expands the bounds if a piece overhangs the desk.
export function fitDrawing(SV, IMG, f, label) {
  if (f.sum.bad) return IMG.svg(f.setup, label);
  const { desk, pick, pos } = f.setup;
  const pct = (mm, total) => (100 * mm / total).toFixed(4) + '%';
  return `<div class="fit-drawing desk-dots" role="img" aria-label="${esc(label)}" style="aspect-ratio:${desk.w}/${desk.d}">${f.sum.cats.map(c => {
    const item = SV.get(c, pick[c]);
    return `<span style="left:${pct(pos[c].x, desk.w)};top:${pct(pos[c].y, desk.d)};width:${pct(item.w, desk.w)}">${planArt(c, item)}</span>`;
  }).join('')}</div>`;
}

const PIECE = { keyboard: 'keyboard', pad: 'mouse pad', mouse: 'mouse' };
const list = (items, word) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + word + ' ' + items[items.length - 1];

function verdict(f, desk) {
  const m = f.monitor;
  if (f.sideRoom < 0) return { lvl: 2, line: `No. The ${m.name} is ${both(-f.sideRoom)} wider than a ${desk.name} desk.` };
  // settle() leaves out a piece that can't fit, so a setup that "fits" may be missing one.
  const left = ['keyboard', 'pad', 'mouse'].filter((c) => !f.setup.pick[c]);
  if (left.length && f.sum.worst < 2) {
    const kept = ['keyboard', 'mouse', 'pad'].filter((c) => f.setup.pick[c]).map((c) => PIECE[c]);
    const missing = list(left.map(c => 'a ' + PIECE[c]), 'or');
    return { lvl: 1, missing, line: `Yes, without ${missing}. The ${m.name} fits on a ${desk.name} desk${kept.length ? ' with ' + list(kept.map((p) => 'a ' + p), 'and') : ''}. The suggested layout leaves out ${missing}.` };
  }
  if (f.sum.worst === 0) return { lvl: 0, line: `Yes. The ${m.name} fits on a ${desk.name} desk with a keyboard, mouse pad and mouse, and leaves ${inch(f.room)} of depth in front of the stand.` };
  if (f.sum.worst === 1) return { lvl: 1, line: `Yes, but it's tight. The monitor fits, and the full setup has ${f.sum.tight} tight spot${f.sum.tight > 1 ? 's' : ''}.` };
  return { lvl: 2, line: `Not with a full setup. The monitor itself ${f.sum.status.monitor.lvl < 2 ? 'fits' : "doesn't fit"}, but ${f.sum.bad} piece${f.sum.bad > 1 ? "s don't" : " doesn't"} fit around it.` };
}

const style = `<style>
main.fit .desk-svg{display:block;width:100%;height:auto;margin:8px 0 4px}
main.fit .verdict{font-size:18px;line-height:28px}
main.fit .lvl{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:baseline}
</style>`;

function dot(lvl) { return `<span class="lvl" style="background:${FIT_COLORS[lvl]}" aria-hidden="true"></span>`; }

const outcomes = { fits: 'Fits', tight: 'Tight', partial: 'Missing gear', fails: "Won't fit" };
function fitRow({ m, f, v, path, outcome }) {
  const room = f.room > 0 ? inch(f.room) : 'none';
  const label = v.missing === 'a mouse pad' ? 'No pad' : outcomes[outcome];
  return `<tr data-filter="${outcome}" data-search="${esc(productTerms('monitor', m))}">
    <td><a href="${path}">${esc(m.name)}</a><span class="compact-size">${inch(m.w)} wide · Front space ${room}</span></td>
    <td class="measure">${inch(m.w)}</td><td class="measure">${room}</td>
    <td>${dot(v.lvl)}${esc(label)}</td>
  </tr>`;
}

export function fitPages(SV, IMG) {
  const monitors = SV.catalog.monitor.filter(m => SV.forSale(m) || referenceMonitor(m));
  const pages = [];
  for (const desk of FIT_DESKS) {
    const rows = [];
    for (const m of monitors) {
      const f = fitFor(SV, IMG, desk, m.id);
      const v = verdict(f, desk);
      const path = `/fit/${m.id}-on-${desk.slug}-desk`;
      const outcome = v.missing ? 'partial' : ['fits', 'tight', 'fails'][v.lvl];
      if (SV.forSale(m)) rows.push({ m, f, v, path, outcome });
      const title = `Will the ${m.name} fit on a ${desk.name} desk? | SetupViz`;
      const description = `${v.line} Checked to scale with the monitor's sourced measurements.`;
      const checked = ['monitor', 'keyboard', 'mouse', 'pad'].filter((c) => f.sum.cats.includes(c)).map((c) => {
        const item = SV.get(c, f.setup.pick[c]), st = f.sum.status[c];
        const action = amazonAction(item, true);
        const price = st.lvl < 2 && item.asin && SV.forSale(item) ?
          `<a class="fit-price" ${SV.paidLinkAttrs(item.asin, c === 'monitor' ? 'fit' : 'fit-gear')} aria-label="${action} for ${esc(item.name)} (opens in a new tab)" aria-describedby="fitPaid">${action} <span aria-hidden="true">↗</span></a>` : '';
        const kind = c === 'pad' ? (SV.isMat(item) ? 'Desk mat' : 'Mouse pad') : SV.labels[c];
        return `<li><div><span>${dot(st.lvl)}${esc(kind)} · ${esc(WORD[st.lvl])}${item.retired ? ' · Reference only' : ''}</span>
          <a href="/gear/${esc(item.id)}">${esc(item.name)}</a>${st.lvl ? `<span>${esc(st.msg)}</span>` : ''}</div>${price}</li>`;
      }).join('\n');
      const advice = fixes(f).map((t) => `<li>${esc(t)}</li>`).join('\n');
      const others = FIT_DESKS.filter((o) => o !== desk).map((o) => `<li><a href="/fit/${m.id}-on-${o.slug}-desk">${esc(m.name)} on a ${esc(o.name)} desk</a></li>`).join('\n');
      const imageAlt = `${m.name} on a ${desk.name} desk, from above${v.missing ? ' without ' + v.missing : ' with a keyboard, mouse pad and mouse'}`;
      const ld = [
        breadcrumbs([['Will it fit?', '/fit'], [desk.name + ' desks', `/fit/${desk.slug}-desk`], [m.name, path]]),
        faq([[`Will the ${m.name} fit on a ${desk.name} desk?`, v.line + ' Estimated fit from the manufacturer\'s measurements; verify before buying.']]),
      ];
      const body = head(title, description, path, { image: ogSetup(f.code), imageAlt, ld }) + style + `
<main class="legal gear fit">
  <p class="crumbs"><a href="/fit">Fit guides</a> / <a href="/fit/${desk.slug}-desk">${esc(desk.name)} desks</a></p>
  <div class="fit-overview">
    <h1>Will the ${esc(m.name)} fit on a ${esc(desk.name)} desk?</h1>
    <p class="verdict">${dot(v.lvl)}${esc(v.line)}</p>
    <figure>${fitDrawing(SV, IMG, f, imageAlt)}<figcaption>Top view to scale · Estimated fit</figcaption></figure>
    <div class="cta"><a class="pill price-button" href="#gear">Gear &amp; prices ↓</a>${m.retired ? '' : `<a class="pill pill-dark" href="/builder?try=monitor:${esc(m.id)}">Try on my desk</a>`}</div>
  </div>
  ${availabilityNote(SV, m, desk)}
  <section class="shop-fit" id="gear" aria-labelledby="checkedTitle">
    <h2 id="checkedTitle">Gear in this layout</h2>
    ${v.missing ? `<p>We left out ${esc(v.missing)} to avoid an overlap or overhang.</p>` : ''}
    <p class="paid" id="fitPaid">Paid links to Amazon · We may earn a commission. Verify measurements before buying.</p>
    <ul>${checked}</ul>
    <div class="cta"><a class="pill pill-light" href="/builder?s=${f.code}">Edit this layout</a></div>
  </section>
  ${smallerPad(SV, IMG, f)}
  ${advice ? `<h2>How to make it fit</h2>\n<ul>\n${advice}\n</ul>` : ''}
  <h2>Desk measurements</h2>
  <table>
<tr><th scope="row">Desk</th><td>${esc(desk.name)} (${esc(desk.metric)}), ${esc(desk.note)}</td></tr>
<tr><th scope="row">Monitor width</th><td>${both(m.dims?.w ?? m.w)}, leaving ${f.sideRoom >= 0 ? both(f.sideRoom) + ' across the desk' : 'nothing: it is wider than the desk'}</td></tr>
<tr><th scope="row">Depth with the stand</th><td>${both(m.d)}</td></tr>
<tr><th scope="row">Depth left in front of the stand</th><td>${f.room > 0 ? both(f.room) : 'none'}</td></tr>
  </table>
  <h2>Other desk sizes</h2>
  <ul>
${others}
  </ul>
  <p><a href="/gear/${esc(m.id)}">${esc(m.name)} dimensions</a></p>
</main>
` + foot;
      pages.push({ name: path.slice(1) + '.html', path, body });
    }
    rows.sort((a, b) => a.v.lvl - b.v.lvl || b.f.room - a.f.room || a.m.name.localeCompare(b.m.name));
    const counts = Object.fromEntries(Object.keys(outcomes).map(key => [key, rows.filter(r => r.outcome === key).length]));
    const choices = Object.entries(outcomes).filter(([key]) => counts[key]);
    const noPad = rows.filter(r => r.v.missing === 'a mouse pad').length;
    const hubPath = `/fit/${desk.slug}-desk`;
    const rec = SV.recommend(NONE, desk);
    const start = { desk: { w: desk.w, d: desk.d }, pick: rec, pos: SV.layout(desk, rec) };
    const hubTitle = `What fits on a ${desk.name} (${desk.metric}) desk | SetupViz`;
    const hubDesc = `${counts.fits} of ${rows.length} monitors fit on a ${desk.name} desk with a keyboard, mouse pad and mouse. See which ones, to scale.`;
    const table = rows.map(fitRow).join('\n');
    const hubLd = [
      breadcrumbs([['Will it fit?', '/fit'], [desk.name + ' desks', hubPath]]),
      faq([[`What monitors fit on a ${desk.name} desk?`, `${hubDesc.replace(' See which ones, to scale.', '')} Most room in front of the stand: ${rows.filter((r) => r.v.lvl === 0).slice(0, 3).map((r) => r.m.name).join(', ') || 'none'}.`]]),
    ];
    const hub = head(hubTitle, hubDesc, hubPath, { image: ogSetup(SV.encode(start, NONE)), imageAlt: `Suggested setup on a ${desk.name} desk, from above`, ld: hubLd }) + style + `
<main class="legal gear fit">
  <p><a href="/fit">Will it fit?</a></p>
  <h1>What fits on a ${esc(desk.name)} desk</h1>
  <p>Of ${rows.length} monitors we checked on this ${esc(desk.metric)} desk, ${counts.fits} fit with a keyboard, mouse pad and mouse.${counts.tight ? ` Another ${counts.tight} ${counts.tight === 1 ? 'is' : 'are'} tight.` : ''}${counts.partial ? ` ${counts.partial} ${counts.partial === 1 ? 'layout leaves' : 'layouts leave'} out ${noPad === counts.partial ? 'the mouse pad' : 'a piece of gear'}.` : ''}${counts.fails ? ` ${counts.fails} won't fit.` : ''}</p>
  <div class="example-setup">
    ${IMG.svg(start, `Suggested setup on a ${desk.name} desk, from above`)}
    <div>
    <h2>Suggested setup</h2>
    <ul>
${['monitor', 'keyboard', 'mouse', 'pad'].filter((c) => rec[c]).map((c) => `<li>${esc(SV.labels[c])}: <a href="/gear/${esc(rec[c])}">${esc(SV.get(c, rec[c]).name)}</a></li>`).join('\n')}
    </ul>
    <div class="cta"><a class="pill pill-light" href="/builder?s=${SV.encode(start, NONE)}">Open in builder</a></div>
    </div>
  </div>
  <h2 id="monitors">Compare monitors</h2>
  <p class="fit-explanation">Front space is the depth left between the stand and the front of the desk. Fit is an estimate. Verify measurements before buying.</p>
  ${browseTools('Search monitors', 'fit', [['', 'All fit results'], ...choices.map(([key, label]) => [key, key === 'partial' && noPad === counts.partial ? 'No pad' : label])])}
  <table class="monitor-results" data-results aria-labelledby="monitors">
    <thead><tr><th scope="col">Monitor</th><th class="measure" scope="col">Width</th><th class="measure" scope="col">Front space</th><th scope="col">Setup fit</th></tr></thead>
    <tbody>${table}</tbody>
  </table>
</main>
<script data-page-script></script>
` + foot;
    pages.push({ name: hubPath.slice(1) + '.html', path: hubPath, body: hub });
  }
  const index = head('Will it fit on my desk? Monitor and desk size checks | SetupViz', 'Check whether a monitor, keyboard, mouse pad and mouse fit on common desk sizes, to scale, from sourced measurements.', '/fit') + style + `
<main class="legal gear fit">
  <h1>Will it fit on my desk?</h1>
  <p>Pick a desk size to compare monitors and see how much space each stand leaves for a keyboard, mouse pad and mouse.</p>
  <ul class="desk-guides">
${FIT_DESKS.map(d => `<li><a href="/fit/${d.slug}-desk"><span>${esc(d.name)}</span><span>${esc(d.metric)}</span></a></li>`).join('\n')}
  </ul>
  <p>Different size? <a href="/desk">Enter your own measurements</a> or <a href="/gear?category=monitor">look up a monitor</a>.</p>
</main>
` + foot;
  pages.push({ name: 'fit.html', path: '/fit', body: index });
  return pages;
}

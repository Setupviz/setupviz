import { esc } from '../src/html.js';
import { amazonAction } from '../src/affiliate.js';
import { sizeGuides, sizeExample, guideResult, mousePairs, sizeText } from '../src/sizing.js';
import { sizeDrawing } from '../src/size-drawing.js';
import { head, foot, breadcrumbs } from './gear-pages.mjs';

const guides = {
  pad: {
    title: 'Mouse pad size calculator | SteelSeries QcK S, M or L',
    heading: 'Which mouse pad fits?',
    intro: 'Measure the space beside your keyboard to compare three SteelSeries QcK pads.',
    description: 'Find the largest SteelSeries QcK mouse pad that fits beside your keyboard. Compare Small, Medium and Large in inches or centimeters.',
    fields: ['Free width', 'Free depth'],
    caption: 'Dashed outline shows your free space.',
    imageAlt: 'A SteelSeries QcK Medium fits in a 14 by 12 inch space. The Large extends beyond both edges.',
    items: {
      qcks: 'A short pad for small movements. Trace a full swipe first if you play at low sensitivity.',
      qckm: 'A middle size for a shared desk. You get 7 cm more travel across than on the Small.',
      qckl: 'Room for broad arm movements. Check the distance to the monitor stand as well as the desk edge.',
    },
    advice: [
      ['How to measure around a monitor stand', 'Put the keyboard where you actually type. Measure from its side to the desk edge, then from the front of the desk to the nearest obstruction. Use the narrowest gap if a stand leg sticks out.'],
      ['Should you take the largest pad?', 'Only if you use the space. Mark the corners with tape and try a long swipe. A 32 cm pad with a 6.2 cm mouse gives the mouse body about 25.8 cm of total travel. Leave a little extra room for your hand.'],
    ],
    comparison: ['steelseries-qck-small-vs-medium', 'Compare QcK Small and Medium on the same desk'],
  },
  keyboard: {
    title: 'Keyboard size calculator | Compact, 75% or full size',
    heading: 'Which keyboard fits?',
    intro: 'Enter your total clear width and how much of it you need for the mouse.',
    description: 'See how much mouse space you keep with three keyboard widths. Compare Logitech K380s, AULA F75 and Logitech K120 in inches and centimeters.',
    fields: ['Total width', 'Mouse space'],
    caption: 'Shaded area shows the mouse space you set aside.',
    imageAlt: 'Switching from a 450 mm K120 to a 279 mm K380s frees 171 mm for the mouse.',
    items: {
      k380s: 'Compact Bluetooth layout with round keys. Skips the number pad to free up mouse space.',
      epf75: 'A 75% layout with arrow keys and a function row. Check the height if you use a wrist rest.',
      k120: 'A wired, full-size layout with a number pad for data entry. Leave room behind it for the cable.',
    },
    advice: [
      ['Do you need a number pad?', 'For frequent spreadsheet work, start with the full-size K120. If you rarely use the number pad, the K380s frees 17.1 cm of width. The F75 keeps a separate function row in between those two sizes.'],
      ['Check the front edge too', 'The calculation covers side-by-side width. Measure from the front of your desk to the stand or shelf. Allow room for your wrists, plugs and cable bends beyond the keyboard depth.'],
    ],
    comparison: ['logitech-mx-keys-s-vs-mx-keys-mini', 'Compare MX Keys S and Mini on a work desk'],
  },
  mouse: {
    title: 'Mouse size guide by hand length | Work and gaming',
    heading: 'Which mouse fits?',
    intro: 'Measure from your wrist crease to the tip of your middle finger. Fit is an estimate.',
    description: 'Measure your hand, then compare mice for work or gaming. See the length, width and weight of two options for small, medium or large hands.',
    caption: 'Same scale. Shapes are approximate.',
    imageAlt: 'Logitech M650 and MX Master 3S shown at the same scale, 61 mm and 84.3 mm wide.',
    items: {
      m185: 'Short body for small hands and fingertip control. Check for a free USB port for its receiver.',
      m650: 'Narrow body for palm or claw grips. Check the seller, condition and standard size on Amazon. The M650 L is larger.',
      mxm3s: 'A wider body and thumb rest for a right-handed palm grip. This edition connects over Bluetooth.',
      mxmaster4: 'A broad right-handed mouse with palm support. Allow room for the thumb side and the heavier body.',
      g203: 'A light wired option for claw or fingertip control. Give the cable some slack behind your pad.',
      g305: 'Compact wireless body for claw or fingertip grips. The wired G203 has the same footprint and weighs 14 g less.',
      gpx2: 'A light, symmetrical body for switching between palm, claw and fingertip grips.',
      da3: 'The raised back supports a palm grip. Allow extra desk space for the cable.',
      vv3p: 'A long, light body for claw and fingertip grips. Check the hump height if you rest your entire palm on the mouse.',
    },
    advice: [
      ['Between two sizes?', 'Try both groups and compare the lengths to a mouse you already like. A shorter shell lets your fingers do more of the work. A longer shell can support more of your palm.'],
      ['Check the grip before you choose', 'Hand length is a starting point. Width, hump position and grip also affect comfort. The size groups and grip suggestions are our estimates. Check the exact model and handedness before buying.'],
    ],
    comparison: ['logitech-g305-vs-g203', 'Compare the wired G203 and wireless G305'],
  },
};

function controls(cat, guide) {
  if (cat === 'mouse') return `<div class="size-inputs">
    <label>Hand length<select id="hand-size">
      <option value="small">Under 17 cm (6.7 in)</option>
      <option value="medium" selected>17–19 cm (6.7–7.5 in)</option>
      <option value="large">Over 19 cm (7.5 in)</option>
    </select></label>
    <label>Main use<select id="mouse-use"><option value="work">Work</option><option value="gaming">Gaming</option></select></label>
  </div>`;
  const { start, presets } = sizeGuides[cat];
  return `<div class="size-unit"><span id="size-source">Example sizes</span>
    <div role="group" aria-label="Measurement unit"><button type="button" data-unit="in" aria-pressed="true">in</button><button type="button" data-unit="cm" aria-pressed="false">cm</button></div></div>
    <div class="size-inputs">${guide.fields.map((name, i) =>
      `<label>${name} <span class="size-suffix">(in)</span><input aria-describedby="size-error" inputmode="decimal" maxlength="9" autocomplete="off" value="${start[i]}"></label>`).join('')}</div>
    <div class="size-presets" role="group" aria-label="Example measurements"><span>Try</span>${presets.map((pair, i) =>
      `<button type="button" data-preset="${i}">${cat === 'pad' ? pair.join(' × ') : pair[0]} in</button>`).join('')}</div>`;
}

// All paid URLs are generated at build time from known active products.
// The browser changes selection and visibility only.
function product(cat, guide, p, result) {
  const index = result.choices.indexOf(p);
  const main = p === result.matches[0];
  const fits = result.matches.includes(p);
  const mouse = cat === 'mouse';
  const name = esc(p.name);
  const action = amazonAction(p);
  const specs = mouse ? `${p.d} mm long · ${p.w} mm wide · ${p.g} g` :
    `${sizeText(p.w, 'in')} × ${sizeText(p.d, 'in')} · ${p.w} × ${p.d} mm`;
  const marker = mouse ? (index === 0 ? 'A' : 'B') : fits ? 'Fits' : 'Too large';
  return `<article class="size-choice" data-id="${p.id}" data-w="${p.w}" data-d="${p.d}" data-match="${main ? 'first' : fits ? 'also' : 'miss'}"${index < 0 ? ' hidden' : ''}>
    <div class="size-heading"><span class="size-mark">${marker}</span><h2>${name}</h2></div>
    <p class="size-spec">${specs}</p>
    <p class="size-room"${mouse ? ' hidden' : ''}>${esc(result.notes[index] || '')}</p>
    <p class="size-why">${esc(guide.items[p.id])}</p>
    <div class="size-actions">
      <a class="pill price-button" ${p.attrs} aria-describedby="size-disclosure" aria-label="${action} for ${name} (opens in a new tab)"${fits ? '' : ' hidden'}>${action} <span aria-hidden="true">↗</span></a>
      <a class="size-details" href="/gear/${p.id}" aria-label="Details for ${name}">Details →</a>
    </div>
  </article>`;
}

export function sizePages(SV) {
  return Object.entries(guides).map(([cat, guide]) => {
    const { path, label } = sizeGuides[cat];
    const products = Object.keys(guide.items).map(id => {
      const p = SV.get(cat, id);
      if (!SV.forSale(p) || (p.checkAvailability && p.checkAvailability !== 'offers') || !p.asin || !p.dimsSource) {
        throw new Error('Review size guide choice ' + id);
      }
      return { ...p, attrs: SV.paidLinkAttrs(p.asin, 'size-' + cat) };
    });
    if (cat === 'mouse') for (const [hand, uses] of Object.entries(mousePairs)) {
      for (const ids of Object.values(uses)) for (const id of ids) {
        if (!products.find(p => p.id === id)?.hands.includes(hand)) throw new Error('Review hand size for ' + id);
      }
    }
    const selection = sizeExample(cat);
    const result = guideResult(cat, products, selection);
    const order = [...new Set([...result.matches, ...result.choices, ...products])];
    const image = '/og-size-' + cat + '-v1.png';
    const ld = breadcrumbs([['All gear', '/gear'], [label + ' size guide', path]]);
    const others = Object.entries(sizeGuides).filter(([c]) => c !== cat).map(([, v]) =>
      `<a href="${v.path}">${v.label} size</a>`).join('');
    const body = head(guide.title + ' | SetupViz', guide.description, path, { ld, image, imageAlt: guide.imageAlt }) + `
<main class="legal gear sizer" data-sizer="${cat}">
  <p class="crumbs"><a href="/gear">All gear</a> / ${label} size guide</p>
  <h1>${esc(guide.heading)}</h1>
  <p class="size-intro">${esc(guide.intro)}</p>
  <div class="size-grid">
    <div class="size-panel">
      <div class="size-controls" hidden>${controls(cat, guide)}</div>
      <noscript>${cat === 'mouse' ? 'Example for medium hands and work.' : 'Example in inches · ' + sizeGuides[cat].start.join(cat === 'pad' ? ' × ' : ' total, reserving ')} Enable JavaScript to change the example.</noscript>
      <p id="size-error" role="alert"></p>
      <figure class="desk-dots"><div id="size-diagram">${sizeDrawing(cat, result, selection)}</div><figcaption>${guide.caption}</figcaption></figure>
    </div>
    <div class="size-results">
      <p class="size-summary" role="status">${esc(result.summary)}</p>
      <p class="paid" id="size-disclosure">Paid links to Amazon.com (US). We may earn a commission.</p>
      <div id="size-choices">${order.map(p => product(cat, guide, p, result)).join('')}</div>
    </div>
  </div>
  <button type="button" class="size-copy pill pill-dark" hidden>${cat === 'mouse' ? 'Copy guide link' : 'Copy link with these sizes'}</button>
  <section class="size-advice">
    ${guide.advice.map(([question, answer]) => `<h2>${esc(question)}</h2><p>${esc(answer)}</p>`).join('\n')}
    <p>Measurements come from manufacturer specifications linked on each details page. Sizes may be rounded.</p>
    <a href="/compare/${guide.comparison[0]}">${esc(guide.comparison[1])} →</a>
  </section>
  <div class="size-more"><a href="/gear?category=${cat}">All ${cat === 'mouse' ? 'mice' : label.toLowerCase() + 's'}</a>${others}<a href="/builder">Desk builder →</a></div>
</main>
<script data-page-script></script>` + foot;
    return { name: path.slice(1) + '.html', path, body };
  });
}

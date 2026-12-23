// Review committed items only. A choice follows its product while the page
// is open. Previewing a swap or removing a product can never add it to a cart.
import { get, forSale, labels } from './products.js';
import { FIT_WORDS } from './fit-words.js';
import { cartUrl, productUrl, isAsin, paidLinkAttrs, referralPath, amazonAction } from './affiliate.js';
import { esc } from './html.js';
import { track } from './client.js';
import { watchPaidLinks } from './referrals.js';

const order = ['monitor', 'keyboard', 'mouse', 'pad'];
const external = 'rel="sponsored nofollow noopener" target="_blank"';
const arrow = ' <span aria-hidden="true">↗</span>';
// Cached /data.js can predate the label helper used by a new page script.
// Its product and cart link builders still work.
const itemAction = typeof amazonAction === 'function' ? amazonAction : () => 'View on Amazon';

export function shoppingList(from, demo){
  watchPaidLinks();
  const buttons = document.querySelectorAll('[data-shop]');
  const choices = new Map();
  let rows = [];
  const place = from === 'home' ? 'home' : from + '-list';

  function rowHtml(row){
    const { item, cat, level, dims } = row;
    const available = forSale(item) && isAsin(item.asin);
    const allowed = available && level < 2;
    const checked = allowed && (choices.has(item.id) ? choices.get(item.id) : level === 0 && !item.checkAvailability);
    const name = esc(item.name);
    const action = !available ? 'Unavailable' : !allowed ? 'Check fit' :
      '<a class="shop-price" ' + paidLinkAttrs(item.asin, place, demo) +
        ' aria-describedby="shopPaid" aria-label="' + itemAction(item) + ' for ' + name + ' (opens in a new tab)">Amazon' + arrow + '</a>';
    const warning = item.checkAvailability === 'offers' ? 'Check seller and condition before selecting' : 'Check availability before selecting';
    return '<li class="shop-row" data-fit="' + level + '">' +
      '<label><input type="checkbox" value="' + esc(item.id) + '"' + (checked ? ' checked' : '') + (allowed ? '' : ' disabled') + '>' +
      '<span><span class="shop-meta">' + esc(labels[cat]) + ' · <span>' + esc(FIT_WORDS[level]) + '</span></span>' +
      '<strong>' + name + '</strong><span class="shop-meta">' + esc(dims) + (cat === 'monitor' ? ' with stand' : '') + '</span>' +
      (allowed && item.checkAvailability ? '<span class="shop-meta shop-warning">' + warning + '</span>' : '') + '</span></label>' +
      '<div class="shop-links">' + action + '<a href="/gear/' + esc(item.id) + '" aria-label="Specs for ' + name + '">Specs</a></div></li>';
  }

  function open(event){
    if (!rows.length) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'shop-dialog';
    dialog.setAttribute('aria-labelledby', 'shopTitle');
    const caution = rows.some(r => r.level === 2) ? "Items that won't fit are excluded. Adjust the layout before buying." :
      rows.some(r => r.level === 1) ? 'Tight items start unchecked. Verify their clearance first.' : '';
    dialog.innerHTML = '<div class="shop-body"><div class="shop-head"><h2 id="shopTitle">Shop this setup</h2>' +
      '<button type="button" autofocus aria-label="Close shopping list">×</button></div>' +
      '<p>Uncheck anything you already own. Verify fit before buying.</p>' +
      (caution ? '<p class="shop-warning">' + esc(caution) + '</p>' : '') +
      '<p id="shopPaid">Paid links to Amazon · We may earn a commission.</p>' +
      '<ul>' + rows.map(rowHtml).join('') + '</ul>' +
      '<div class="shop-foot"><span role="status"></span><a id="buyAll" aria-describedby="shopPaid shopHint" ' + external + '></a>' +
      '<p id="shopHint"></p></div></div>';
    const link = dialog.querySelector('#buyAll');
    function update(){
      const selected = new Set(Array.from(dialog.querySelectorAll('input:checked:not(:disabled)'), box => box.value));
      const items = rows.filter(r => selected.has(r.item.id)).map(r => r.item);
      const asins = items.map(item => item.asin);
      const count = asins.length;
      dialog.querySelector('[role="status"]').textContent = count + ' of ' + rows.length + ' selected';
      dialog.querySelector('#shopHint').textContent = count > 1 ?
        'Choose “Add to Cart” on Amazon to confirm. If an item is missing, open its Amazon link above.' :
        'Check the model, price and availability on Amazon before buying.';
      if (!count) {
        link.removeAttribute('href');
        link.removeAttribute('data-referral');
        link.setAttribute('aria-disabled', 'true');
        link.textContent = dialog.querySelector('input:enabled') ? 'Select an item to continue' : 'No items available for this layout';
        return;
      }
      link.removeAttribute('aria-disabled');
      const source = count === 1 ? place : from + '-cart';
      link.href = count === 1 ? productUrl(asins[0], source) : cartUrl(asins, source);
      link.dataset.referral = referralPath(asins, source, demo);
      link.innerHTML = (count === 1 ? itemAction(items[0]) : 'Review ' + count + ' items on Amazon') + arrow;
    }
    dialog.addEventListener('change', function(e){
      choices.set(e.target.value, e.target.checked);
      update();
    });
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    update();
    document.body.appendChild(dialog);
    // WebKit does not focus a tapped button. Give the native dialog a
    // consistent element to return focus to on close or Escape.
    event.currentTarget.focus({ preventScroll: true });
    dialog.showModal();
    track('shop_' + from, demo);
  }
  buttons.forEach(button => button.addEventListener('click', open));
  return function(pick, status, two){
    rows = order.filter(c => get(c, pick[c]) && status[c]).map(function(cat){
      const item = get(cat, pick[cat]);
      return { cat, item, level: status[cat].lvl, dims: two(item.w, item.d) };
    });
    buttons.forEach(function(button){
      button.disabled = !rows.length;
      const badge = button.querySelector('span');
      if (badge && badge.textContent !== String(rows.length)) badge.textContent = rows.length;
    });
  };
}

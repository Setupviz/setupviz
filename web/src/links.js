// Paid links and the measurement-source note shown with each product.
import { forSale } from './products.js';
import { esc } from './html.js';
import { productUrl, cartUrl, paidLinkAttrs, isAsin } from './affiliate.js';

// Cached shopping scripts read these two names from the links.js registry.
export const amazonLink = productUrl;
export const cartLink = cartUrl;
export function measurementInfo(item){
  var source = item.dimsSource;
  var safe = typeof source === 'string' && /^https:\/\//.test(source);
  var href = safe ? esc(source) : '';
  return '<details class="measurement-info" style="font-size:12px;color:#8F8F8F"><summary>Measurements &amp; estimates</summary><p>' +
    (safe ? '<a href="' + href + '" target="_blank" rel="noopener">Catalog measurement source</a>. ' : 'Measurement source not recorded; verify with the manufacturer. ') +
    'Dimensions may be rounded. Confirm the exact model and measurements before buying.' +
    (item.base ? ' Stock stand outlines and panel positions are estimates from drawings and product photos at neutral tilt; they are not measured 3D models. <a href="https://github.com/Setupviz/setupviz/blob/main/web/monitor-stands.md" target="_blank" rel="noopener">Stand references and estimation notes</a>.' : '') +
    '</p></details>';
}
export function buyLine(item, from, demo){
  if (!forSale(item) || !isAsin(item.asin)) return '<p class="unavail">Not currently available</p>';
  const label = item.checkAvailability ? 'Check availability on Amazon' : 'Check price on Amazon';
  return '<a class="amz" ' + paidLinkAttrs(item.asin, from || 'builder', demo) + ' aria-label="' + label + ' for ' + esc(item.name) + ' (opens in a new tab)">' + label + ' <span aria-hidden="true">↗</span></a><p class="paid">Paid link · We may earn a commission.</p>';
}

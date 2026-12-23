// The same destinations are used in static HTML, the interactive tools and
// old /go bookmarks. Only the product IDs and tracking ID go to Amazon.
import { esc } from './html.js';
import { demoQuery } from './demo.js';

export const AMAZON_TAG = 'setupviz-20';
export const AMAZON_TAGS = Object.freeze({
  home: 'setupvizbuilder-20', builder: 'setupvizbuilder-20', fix: 'setupvizbuilder-20',
  'builder-list': 'setupvizbuilder-20',
  share: 'setupvizshare-20', 'share-list': 'setupvizshare-20',
  product: 'setupvizgear-20', 'product-cart': 'setupvizgear-20',
  fit: 'setupvizgear-20', 'fit-gear': 'setupvizgear-20',
  compare: 'setupvizgear-20', guide: 'setupvizgear-20',
  'size-pad': 'setupvizgear-20', 'size-keyboard': 'setupvizgear-20', 'size-mouse': 'setupvizgear-20',
  'home-cart': 'setupvizcart-20', 'builder-cart': 'setupvizcart-20', 'share-cart': 'setupvizcart-20',
});

function tag(from){
  return Object.hasOwn(AMAZON_TAGS, from) ? AMAZON_TAGS[from] : AMAZON_TAG;
}

export function isAsin(value){
  return typeof value === 'string' && /^[A-Z0-9]{10}$/.test(value);
}

export function amazonAction(item, compact = false){
  if (item.checkAvailability === 'offers') return compact ? 'Amazon offers' : 'See offers on Amazon';
  if (item.checkAvailability) return compact ? 'Amazon listing' : 'Check availability on Amazon';
  return compact ? 'Amazon price' : 'Check price on Amazon';
}

export function productUrl(asin, from){
  if (!isAsin(asin)) return '';
  return 'https://www.amazon.com/dp/' + asin + '?tag=' + tag(from);
}

export function cartUrl(asins, from){
  if (!Array.isArray(asins) || !asins.length || asins.length > 10 ||
      !asins.every(isAsin) || new Set(asins).size !== asins.length) return '';
  // Keep the cart form's AssociateTag and the standard tag identical.
  const id = tag(from);
  const parts = ['AssociateTag=' + id];
  asins.forEach((asin, i) => parts.push('ASIN.' + (i + 1) + '=' + asin, 'Quantity.' + (i + 1) + '=1'));
  parts.push('tag=' + id);
  return 'https://www.amazon.com/gp/aws/cart/add.html?' + parts.join('&');
}

// A first-party count is independent of the purchase link. No redirect,
// local storage, cookie or analytics response is needed for attribution.
export function referralPath(asins, from, demo){
  const path = asins.length === 1 ? asins[0] + '?' : 'cart?a=' + asins.join(',') + '&';
  return '/e/' + path + 'from=' + encodeURIComponent(from) + demoQuery(demo);
}

export function paidLinkAttrs(asin, from, demo){
  const href = productUrl(asin, from);
  if (!href) return '';
  return 'href="' + esc(href) + '" data-referral="' + esc(referralPath([asin], from, demo)) +
    '" rel="sponsored nofollow noopener" target="_blank"';
}

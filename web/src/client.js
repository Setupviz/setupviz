// Keep the original registry names for shopping code cached during deploys.
import { countAction, copyLink } from './actions.js';
import { cartUrl, referralPath } from './affiliate.js';

export const track = countAction;
export const copySetupLink = copyLink;

// A cached share page has this call inline. Its request for an older
// /data.js URL may still reach the latest Worker during a deployment.
export function showBuyAll(button, items, from, demo){
  if (!button) return;
  const asins = items.map(item => item.asin);
  const href = cartUrl(asins, from);
  button.textContent = href ? 'Review on Amazon' : 'Use individual product links';
  button.setAttribute('aria-label', button.textContent);
  if (href) {
    button.href = href;
    button.setAttribute('data-referral', referralPath(asins, from, demo));
    button.removeAttribute('aria-disabled');
  } else {
    button.removeAttribute('href');
    button.removeAttribute('data-referral');
    button.setAttribute('aria-disabled', 'true');
  }
}

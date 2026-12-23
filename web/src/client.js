// Browser-only helpers for step counts and sharing.
import { demoQuery } from './demo.js';
import { cartUrl, referralPath } from './affiliate.js';

// Counts one step (see worker/setups.js EVENTS). No cookie or visitor id.
export function track(name, demo){
  try { if (navigator.sendBeacon) navigator.sendBeacon('/e?n=' + encodeURIComponent(name) + demoQuery(demo)); } catch (e) {}
}
export async function copySetupLink(button, url){
  const original = button.dataset.copyLabel || button.textContent;
  button.dataset.copyLabel = original;
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = 'Link copied';
    clearTimeout(button.copyTimer);
    button.copyTimer = setTimeout(function(){ button.textContent = original; }, 1800);
  } catch {
    window.prompt('Copy this link', url);
  }
}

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

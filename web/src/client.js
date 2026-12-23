// Browser-only helpers for step counts and sharing.
import { demoQuery } from './demo.js';
import { cartLink } from './links.js';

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
  const complete = items.length && items.every(item => item.asin);
  button.textContent = complete ? 'Buy this whole setup' : 'Use individual product links';
  button.setAttribute('aria-label', button.textContent);
  if (complete) {
    button.href = cartLink(items.map(item => item.asin), from, demo);
    button.removeAttribute('aria-disabled');
  } else {
    button.removeAttribute('href');
    button.setAttribute('aria-disabled', 'true');
  }
}

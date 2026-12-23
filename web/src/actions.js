// Browser-only helpers for step counts and sharing.
import { demoQuery } from './demo.js';

// Counts one step (see worker/setups.js EVENTS). No cookie or visitor id.
export function countAction(name, demo){
  try { if (navigator.sendBeacon) navigator.sendBeacon('/e?n=' + encodeURIComponent(name) + demoQuery(demo)); } catch (e) {}
}
export async function copyLink(button, url){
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

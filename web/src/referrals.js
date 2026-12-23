// Direct paid links work even if this script or the beacon is blocked.
// Count real taps, keyboard activations and middle clicks. Never intercept
// the navigation, read an Amazon response or attach data to its URL.
function countReferral(event){
  if (!event.isTrusted || event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
  const link = event.target.closest('a[href][data-referral]');
  if (!link || !link.dataset.referral.startsWith('/e/')) return;
  try { navigator.sendBeacon(link.dataset.referral); } catch {}
}

export function watchPaidLinks(){
  document.addEventListener('click', countReferral);
  document.addEventListener('auxclick', countReferral);
}

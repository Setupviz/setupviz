// Direct paid links work even if this script or the beacon is blocked.
// Count real taps, keyboard activations and middle clicks. Never intercept
// the navigation, read an Amazon response or attach data to its URL.
let firstActivation = true;
function countReferral(event){
  if (!event.isTrusted || event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
  const link = event.target.closest('a[href][data-referral]');
  if (!link || !link.dataset.referral.startsWith('/e/')) return;
  // Scope the flag to this loaded document. No cookie or cross-page ID.
  const first = firstActivation ? '&first=1' : '';
  firstActivation = false;
  const edited = link.closest('[data-sizer][data-edited]') ? '&edited=1' : '';
  try { navigator.sendBeacon(link.dataset.referral + first + edited); } catch {}
}

export function watchPaidLinks(){
  document.addEventListener('click', countReferral);
  document.addEventListener('auxclick', countReferral);
}

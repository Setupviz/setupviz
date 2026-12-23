// The /setups gallery shell. The Worker fills <!--SETUPS--> with published setups.
import { head, foot } from './gear-pages.mjs';

export function galleryPage() {
  const body = head('Desk setups gallery: real setups checked for fit | SetupViz',
    'Desk setups people planned on SetupViz, drawn to scale with every piece checked for fit. Filter by desk size and try any of them on your own desk.', '/setups') + `<style>
main.gallery{max-width:1200px}
.setup-filters{display:flex;flex-wrap:wrap;gap:12px 24px;margin:8px 0 24px;font-size:15px}
.setup-filters span{display:flex;flex-wrap:wrap;gap:8px}
.setup-filters a{padding:6px 12px;border-radius:999px;border:1px solid #2A2A2A;display:flex;align-items:center;justify-content:center;box-sizing:border-box}
.setup-filters a:hover{border-color:var(--line-3)}
.setup-filters a[aria-current]{background:#EDEDED;color:#121212;border-color:#EDEDED}
.setup-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr));gap:20px}
.setup-card{background:#171717;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px}
.setup-card .setup-pic{aspect-ratio:2/1;display:block;position:relative}
.setup-card .desk-svg{position:absolute;inset:0;display:block;width:100%;height:100%}
main.gallery .setup-desk{margin:0;font-size:14px;line-height:22px;color:#CFCFCF}
.setup-gear{margin:0;padding-left:18px;font-size:13px;line-height:20px;color:#8F8F8F}
main.gallery .setup-acts{margin-top:auto;padding-top:6px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14px}
.setup-acts a{display:inline-flex;align-items:center;min-height:44px}
.vote{min-height:44px;min-width:64px;border-radius:8px;border:1px solid #2A2A2A;background:none;color:#EDEDED;font:inherit;cursor:pointer}
.vote[aria-pressed="true"]{border-color:#5BE38A;color:#5BE38A;cursor:default}
.vote[aria-busy="true"]{cursor:progress}
.vote-note{font-size:13px;line-height:20px;color:#F5C542}
.vote-note:empty{display:none}
.setup-pager{display:flex;gap:24px;margin-top:24px}
@media(max-width:600px){
  main.gallery{padding:32px 16px}
  .setup-filters{margin-bottom:10px;gap:10px;font-size:14px}
  .setup-filters span{width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  .setup-filters a{min-height:44px;padding:6px}
}
@media(pointer:coarse){.setup-filters a{min-height:44px}}
</style>
<main class="legal gallery">
  <h1>Desk setups</h1>
  <p>Explore real layouts drawn to scale. Try one on your desk or <a href="/builder">build and publish yours</a>.</p>
  <!--SETUPS-->
</main>
<script>
(function(){
  var voted = {};
  try {
    var stored = JSON.parse(localStorage.getItem('sv-votes'));
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) voted = stored;
  } catch (e) {}
  document.querySelectorAll('.vote').forEach(function(b){
    var id = b.dataset.id;
    var note = b.closest('.setup-card').querySelector('.vote-note');
    function markVoted(){
      b.setAttribute('aria-pressed', 'true');
      b.setAttribute('aria-disabled', 'true');
      var count = b.querySelector('span').textContent;
      b.setAttribute('aria-label', 'Upvoted, ' + count + (count === '1' ? ' vote' : ' votes'));
    }
    if (voted[id]) markVoted();
    b.addEventListener('click', async function(){
      if (voted[id] || b.hasAttribute('aria-busy')) return;
      note.textContent = '';
      b.setAttribute('aria-busy', 'true');
      try {
        var reply = await fetch('/api/setups/' + id + '/vote', { method: 'POST' });
        if (reply.status === 429) {
          note.textContent = 'Too many votes. Wait a minute and try again.';
          return;
        }
        var res = reply.ok && await reply.json();
        if (!res || !Number.isInteger(res.votes) || res.votes < 1) throw new Error('Vote failed');
        voted[id] = 1;
        try { localStorage.setItem('sv-votes', JSON.stringify(voted)); } catch (e) {}
        b.querySelector('span').textContent = res.votes;
        markVoted();
      } catch (e) {
        note.textContent = "Couldn't record your vote. Please try again.";
      } finally {
        b.removeAttribute('aria-busy');
      }
    });
  });
})();
</script>
` + foot;
  return { name: 'setups.html', path: '/setups', body };
}

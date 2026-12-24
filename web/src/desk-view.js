// Tiny bridge shared by the example, builder and read-only setup. No WebGL
// context, rendering library or animation work until a visitor requests it.
import { deskModel } from './desk-model.js';

export function deskView(plan, changed){
  const group = document.querySelector('[data-viewer]');
  if (!group) return { update(){}, fragment(){ return ''; }, save(){ return false; } };
  const top = group.querySelector('[data-view="plan"]');
  const three = group.querySelector('[data-view="3d"]');
  const host = document.createElement('div');
  host.className = 'desk-studio';
  host.hidden = true;
  const note = document.createElement('p');
  note.className = 'desk-view-note';
  note.setAttribute('role', 'status');
  plan.after(host, note);
  const mode = /^#3d(?:-(walnut|white|black))?$/;
  const linked = location.hash.match(mode);
  let setup, unit, viewer, loading, finish = linked?.[1] || 'ash';
  // A fragment also follows the short link redirect. The layout code and
  // storage stay independent of the display mode and camera.
  function fragment(){
    return viewer ? '#3d' + (finish === 'ash' ? '' : '-' + finish) : '';
  }
  function syncLinks(){
    // The builder already uses some hashes for temporary plans and jump
    // links. Leave those intact, along with any edits saved in history.state.
    if (!location.hash || mode.test(location.hash)) {
      const url = new URL(location.href);
      url.hash = fragment();
      if (url.href !== location.href) {
        try { history.replaceState(history.state, '', url); }
        catch { /* The Share button still uses the active view. */ }
      }
    }
    changed(!!viewer);
  }
  function show(active){
    top.setAttribute('aria-pressed', String(!active));
    three.setAttribute('aria-pressed', String(active));
    three.removeAttribute('aria-busy');
    plan.hidden = active;
    host.hidden = !active;
    host.parentElement.classList.toggle('viewing-3d', active);
    note.textContent = active ? '3D shapes and finishes are approximate.' : '';
    syncLinks();
  }
  function close(message){
    loading = null;
    if (viewer) {
      const old = viewer;
      viewer = null;
      old.dispose();
    }
    host.replaceChildren();
    show(false);
    if (message) note.textContent = message;
  }
  function failed(){
    close('3D preview unavailable. You can still check the fit in Top view.');
    if (!document.activeElement || document.activeElement === document.body) top.focus({ preventScroll: true });
  }
  function refresh(){
    if (!viewer) return;
    try { viewer.update(deskModel(setup, unit)); }
    catch { failed(); }
  }
  async function open(){
    if (viewer || loading || !setup) return;
    const request = loading = {};
    note.textContent = 'Loading 3D view…';
    three.setAttribute('aria-busy', 'true');
    try {
      const module = await import(group.dataset.viewer);
      if (request !== loading) return;
      viewer = module.createViewer(host, finish, value => { finish = value; syncLinks(); }, failed);
      loading = null;
      show(true);
      refresh();
      // On phones the switch can be the last control above the fold.
      // Keep the result visible without disturbing a layout already in view.
      const box = host.getBoundingClientRect();
      if (viewer && (box.bottom > innerHeight + 1 || box.top < 56)) {
        host.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
    } catch {
      if (request === loading || viewer) failed();
    }
  }
  top.onclick = () => { if (loading || viewer) close(); };
  three.onclick = open;
  return {
    update(next, nextUnit){
      const first = !setup;
      setup = next;
      unit = nextUnit;
      if (first) {
        top.disabled = three.disabled = false;
        if (linked) open();
      }
      refresh();
    },
    fragment,
    save(){
      if (!viewer) return false;
      viewer.save();
      return true;
    },
  };
}

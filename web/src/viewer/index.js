// Loaded explicitly by desk-view.js, never by the initial page bundle.
import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { buildDesk, lightStudio } from './scene.js';
import { clearMeshes } from './geometry.js';
import { frameDesk, orbitControls } from './camera.js';
import { finishes } from './textures.js';
import studioStyles from './studio.css';

// The module runs once, when the first 3D view is requested. Only the
// switch and its loading message need styles on the initial page.
const style = document.createElement('style');
style.textContent = studioStyles;
document.head.append(style);

const icons = {
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  close: 'M5 5l14 14M5 19 19 5',
  save: 'M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  in: 'M5 12h14m-7-7v14',
  out: 'M5 12h14',
  reset: 'M4 10a8 8 0 1 1 1.5 7M4 4v6h6',
  orbit: 'M8 8c-4 .7-6 2.2-6 4s4.5 4.5 10 4.5S22 14.6 22 12c0-1.8-2-3.3-6-4m-7 5 3 3.5-3 3.2M12 3v6',
};

function icon(name){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
}

function controls(host, finish){
  function button(name, label){
    return '<button type="button" data-tool="' + name + '" aria-label="' + label + '" title="' + label + '">' + icon(name) + '</button>';
  }
  const choices = Object.keys(finishes).map(value => {
    const label = value[0].toUpperCase() + value.slice(1);
    return '<button type="button" data-finish="' + value + '" aria-label="' + label + ' desk" title="' + label + '"><i></i></button>';
  });
  host.innerHTML =
    '<canvas tabindex="0" role="img" aria-describedby="orbit-help"></canvas>' +
    '<div class="studio-finishes" role="group" aria-label="Desk finish">' + choices.join('') + '<span></span></div>' +
    '<div class="studio-tools">' + button('save','Save 3D image') + button('expand','Expand 3D view') + '</div>' +
    '<div class="studio-zoom">' + button('reset','Reset camera') + button('out','Zoom out') + button('in','Zoom in') + '</div>' +
    '<span class="studio-hint" id="orbit-help"><span class="studio-warning"></span>' + icon('orbit') +
      '<span class="studio-gesture">Drag to rotate</span><span class="visually-hidden">. Use arrow keys to rotate, plus and minus to zoom, and Home to reset.</span></span>' +
    '<div class="studio-feedback" role="status"></div>';
  const tools = {};
  for (const b of host.querySelectorAll('[data-tool]')) tools[b.dataset.tool] = b;
  tools.canvas = host.querySelector('canvas');
  tools.finishes = host.querySelector('.studio-finishes');
  tools.feedback = host.querySelector('.studio-feedback');
  tools.hint = host.querySelector('.studio-hint');
  tools.warning = host.querySelector('.studio-warning');
  tools.select = value => {
    for (const b of tools.finishes.querySelectorAll('button'))
      b.setAttribute('aria-pressed',String(b.dataset.finish === value));
    tools.finishes.querySelector('span').textContent = value[0].toUpperCase() + value.slice(1);
  };
  tools.select(finish);
  return tools;
}

// Move the same scene into a native dialog for focus handling and Escape.
// Keep a spacer so neither the page nor the sticky sidebar moves underneath.
function expansion(host, button, draw, signal){
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-modal';
  dialog.setAttribute('aria-label','Expanded 3D preview');
  const spacer = document.createElement('div');
  spacer.className = 'studio-hold';
  function label(open){
    button.title = open ? 'Close expanded view' : 'Expand 3D view';
    button.setAttribute('aria-label',button.title);
    button.innerHTML = icon(open ? 'close' : 'expand');
  }
  function restore(){
    if (!spacer.isConnected) return;
    spacer.replaceWith(host);
    dialog.remove();
    label(false);
    button.focus({ preventScroll: true });
    draw();
  }
  button.addEventListener('click',() => {
    if (dialog.open) { dialog.close(); return; }
    spacer.style.height = host.offsetHeight + 'px';
    host.replaceWith(spacer);
    dialog.append(host);
    document.body.append(dialog);
    label(true);
    dialog.showModal();
    draw();
  }, { signal });
  dialog.addEventListener('close',restore,{ signal });
  dialog.addEventListener('click',e => { if (e.target === dialog) dialog.close(); },{ signal });
  signal.addEventListener('abort',() => { if (dialog.open) dialog.close(); restore(); });
}

export function createViewer(host, initialFinish, changed, failed){
  const tools = controls(host,initialFinish);
  const { canvas } = tools;
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!context) throw new Error('WebGL 2 is unavailable');
  const renderer = new WebGLRenderer({ canvas, context, antialias: true });
  renderer.setClearColor(0xf8f8ee);
  const scene = new Scene();
  lightStudio(scene);
  const camera = new OrthographicCamera(-1,1,1,-1,.1,30000);
  const controller = new AbortController();
  const { signal } = controller;
  let model, desk, signature, finish = initialFinish, frame, feedbackTimer;
  const orbit = orbitControls(canvas,tools,draw,signal);
  const observer = new ResizeObserver(draw);
  observer.observe(host);
  expansion(host,tools.expand,draw,signal);

  // Render on demand. An idle preview uses no animation loop.
  function render(width,height,ratio){
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
    frameDesk(camera,model,orbit.state,width,height);
    renderer.render(scene,camera);
  }
  function draw(){
    if (frame || signal.aborted) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!model || !host.clientWidth || !host.clientHeight) return;
      try {
        const ratio = Math.min(window.devicePixelRatio || 1, 2, 3000 / Math.max(host.clientWidth,host.clientHeight));
        render(host.clientWidth,host.clientHeight,ratio);
      } catch { failed(); }
    });
  }

  function update(next){
    const key = JSON.stringify([next,finish]);
    if (signature === key) return;
    const first = !model;
    const nextDesk = buildDesk(next,finish);
    if (desk) { scene.remove(desk); clearMeshes(desk); }
    model = next;
    signature = key;
    desk = nextDesk;
    scene.add(desk);
    const items = Object.values(next.pieces).map(p => p.name);
    tools.hint.dataset.risk = String(next.level);
    tools.warning.hidden = !next.warning;
    tools.warning.textContent = next.warning;
    const parts = items.length ? items.join(', ') + '. ' : '';
    canvas.setAttribute('aria-label','3D view of a ' + next.size + ' desk. ' + parts + next.verdict);
    if (first) orbit.reset(true);
    else draw();
  }

  function notify(text){
    clearTimeout(feedbackTimer);
    tools.feedback.textContent = text;
    feedbackTimer = setTimeout(() => { tools.feedback.textContent = ''; },2400);
  }

  // Draw a crisp, local PNG without controls or any background from the page.
  function save(){
    if (!model) return;
    const image = document.createElement('canvas');
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const ratio = 2160 / Math.max(w,h);
    image.width = Math.round(w * ratio);
    const photoHeight = Math.round(h * ratio);
    const fontSize = Math.round(Math.min(34, image.width / 39));
    image.height = photoHeight + fontSize * 3;
    const out = image.getContext('2d');
    render(w,h,ratio);
    out.drawImage(canvas,0,0);
    draw();
    out.fillStyle = '#151515';
    out.fillRect(0,photoHeight,image.width,image.height);
    out.fillStyle = '#fbfbf6';
    out.textBaseline = 'middle';
    const baseline = photoHeight + fontSize * 1.5;
    out.font = '600 ' + fontSize + 'px Geist, sans-serif';
    out.fillText('SetupViz',fontSize,baseline);
    out.textAlign = 'right';
    out.font = '400 ' + Math.round(fontSize * .85) + 'px Geist, sans-serif';
    out.fillText(model.size + ' · ' + model.verdict,image.width - fontSize,baseline,image.width - fontSize * 8);
    image.toBlob(blob => {
      if (signal.aborted) return;
      if (!blob) { notify('Could not save image'); return; }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'setupviz-3d.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),4000);
      notify('3D image saved');
    },'image/png');
  }

  tools.finishes.addEventListener('click',event => {
    const button = event.target.closest('button');
    if (!button || button.dataset.finish === finish) return;
    finish = button.dataset.finish;
    tools.select(finish);
    update(model);
    changed(finish);
  },{ signal });
  tools.save.addEventListener('click',save,{ signal });
  canvas.addEventListener('webglcontextlost',failed,{ signal });

  return {
    update, save,
    dispose(){
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(feedbackTimer);
      if (desk) clearMeshes(desk);
      renderer.dispose();
      if (!context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

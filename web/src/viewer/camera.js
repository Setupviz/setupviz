// Orthographic, as in the film: the opening move starts directly above
// the plan and settles at 22° elevation, 15.5° to the left of the monitor.
const radians = Math.PI / 180;
const home = { yaw: -15.5, pitch: 22, zoom: 1 };
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

export function frameDesk(camera, model, orbit, width, height){
  const { desk, pieces } = model;
  const yaw = orbit.yaw * radians, pitch = orbit.pitch * radians;
  const cx = Math.cos(yaw), sx = Math.sin(yaw), cy = Math.cos(pitch), sy = Math.sin(pitch);
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  // Fit the desktop and every piece including overhangs. Leave the legs
  // below the frame at the default zoom so the gear gets the available space.
  function bounds(x, z, w, d, low, high){
    for (const u of [x, x + w]) for (const v of [z, z + d]) {
      const a = u * cx - v * sx;
      const b = -(u * sx + v * cx) * sy;
      left = Math.min(left,a);
      right = Math.max(right,a);
      bottom = Math.min(bottom,b + low * cy);
      top = Math.max(top,b + high * cy);
    }
  }
  bounds(0,0,desk.w,desk.d,-Math.min(desk.w * .076, 108),0);
  for (const part of Object.values(pieces)) {
    if (part.stand) {
      const s = part.stand;
      bounds(s.x,s.y,s.w,s.d,0,16);
      bounds(part.x,part.face - part.panelD,part.w,part.panelD,part.h - part.panelH,part.h + 3);
    } else bounds(part.x,part.y,part.w,part.d,0,part.h + 5);
  }
  const margin = Math.min(64, height * .245);
  const scale = Math.min(width * .87 / (right - left), (height - margin * 2) / (top - bottom));
  const w = width / (scale * orbit.zoom), h = height / (scale * orbit.zoom);
  const x = (left + right) / 2 - orbit.panX * w;
  // On portrait screens with spare vertical space, center the whole desk.
  const spare = Math.max(0, (height - 2 * margin) / scale - (top - bottom));
  const lift = Math.min(spare * .35, 322 * cy);
  const y = (bottom + top) / 2 + orbit.panY * h - lift;
  camera.left = x - w/2; camera.right = x + w/2;
  camera.bottom = y - h/2; camera.top = y + h/2;
  camera.position.set(sx * cy,sy,cx * cy).multiplyScalar(12000);
  camera.up.set(-sx * sy,cy,-cx * sy);
  camera.lookAt(0,0,0);
  camera.updateProjectionMatrix();
}

export function orbitControls(canvas, controls, draw, signal){
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { ...home, panX: 0, panY: 0 };
  const pointers = new Map();
  let animation = 0;
  const listen = (element, type, fn) => element.addEventListener(type,fn,{ signal });

  function set(yaw, pitch, zoom, dx = 0, dy = 0){
    state.yaw = yaw;
    state.pitch = clamp(pitch, 5, 90);
    state.zoom = clamp(zoom, .4, 3.5);
    state.panX = clamp(state.panX + dx / canvas.clientWidth, -.46, .46);
    state.panY = clamp(state.panY + dy / canvas.clientHeight, -.46, .46);
    controls.out.disabled = state.zoom <= .4;
    controls.in.disabled = state.zoom >= 3.5;
    draw();
  }
  function stop(){ cancelAnimationFrame(animation); }
  function reset(intro = false){
    stop();
    const prev = intro ? { yaw: 0, pitch: 90, zoom: 1, panX: 0, panY: 0 } : { ...state };
    const yaw = ((prev.yaw - home.yaw) % 360 + 540) % 360 - 180;
    const start = performance.now();
    function frame(now){
      const t = reduced.matches ? 1 : Math.min(1,(now - start) / (intro ? 1050 : 360));
      const k = 1 - t*t*t * (10 + t * (-15 + 6*t));
      state.panX = prev.panX * k;
      state.panY = prev.panY * k;
      set(home.yaw + yaw * k,home.pitch + (prev.pitch - home.pitch) * k,1 + (prev.zoom - 1) * k);
      if (t < 1) animation = requestAnimationFrame(frame);
    }
    frame(start);
  }
  function zoom(factor){
    stop();
    set(state.yaw,state.pitch,state.zoom * factor);
  }
  listen(controls.reset,'click',() => reset());
  listen(controls.out,'click',() => zoom(1 / 1.23));
  listen(controls.in,'click',() => zoom(1.23));
  listen(canvas,'keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const step = { ArrowLeft: [-12,0], ArrowRight: [12,0], ArrowUp: [0,8], ArrowDown: [0,-8] }[event.key];
    if (step) {
      stop();
      set(state.yaw + step[0],state.pitch + step[1],state.zoom);
    } else if (event.key === '+' || event.key === '=') zoom(1.23);
    else if (event.key === '-') zoom(1 / 1.23);
    else if (event.key === 'Home' || event.key === '0') reset();
    else return;
    event.preventDefault();
  });
  listen(canvas,'pointerdown',e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    stop();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  });
  listen(canvas,'pointermove',e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY;
    pointers.set(e.pointerId,e);
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p !== e);
      const dist = p => Math.hypot(p.clientX - other.clientX,p.clientY - other.clientY);
      set(state.yaw,state.pitch,state.zoom * dist(e) / Math.max(1, dist(prev)),dx/2,dy/2);
    } else if (e.shiftKey) set(state.yaw,state.pitch,state.zoom,dx,dy);
    else set(state.yaw - 230 * dx / canvas.clientWidth,state.pitch + 117 * dy / canvas.clientHeight,state.zoom);
  });
  for (const type of ['pointercancel','lostpointercapture','pointerup'])
    listen(canvas,type,e => pointers.delete(e.pointerId));
  // Scrolling past an inline preview must remain possible.
  listen(canvas,'wheel',e => {
    if (!canvas.closest('dialog[open]') || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY,-220,220) * .002));
  });
  signal.addEventListener('abort',stop);
  return { state, reset };
}

import {
  BoxGeometry, DirectionalLight, Group, HemisphereLight, MeshBasicMaterial, PlaneGeometry,
} from 'three';
import { add, block, curvePanel, cylinder, material, plate, slab } from './geometry.js';
import { keyboard, mouse } from './hardware.js';
import { displayMap, surfaceMap, standMap } from './textures.js';

export function lightStudio(scene){
  scene.add(new HemisphereLight(0xfffcf8, 0xe6e4e6, 1.63));
  function light(x, y, z, color, brightness){
    const lamp = new DirectionalLight(color, brightness);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  light(-4,7,4,0xfff9f5,1.58);
  light(4,4,-7,0xf2f5ff,1.42);
  light(-1,1,6,0xffffff,.49);
}

function table(group, model, finish){
  const { w, d } = model.desk;
  const surface = material(0xffffff, { map: surfaceMap(model, finish), shininess: 55, specular: 0x141212 });
  const legs = material(['black','walnut'].includes(finish) ? 0x28292e : 0xd8dadf);
  const metal = material(0x686870);
  slab(group, w/2, -30, d/2, w, 30, d, 18, 5, surface);
  const inset = Math.min(105,w * .08 + 4);
  block(group, w/2, -60, d/2, w - 2*inset, 48, 45, 4, legs);
  for (const x of [inset, w - inset]) {
    const legWidth = Math.min(84, inset * 1.6);
    slab(group, x, -43, d/2, legWidth + 12, 13, d * .8, 14, 2.6, metal);
    slab(group, x, -340, d/2, legWidth, 302, 104, 12, 2, legs);
    slab(group, x, -347, d/2, legWidth - 3, 9, 100, 9, 1.6, metal);
    slab(group, x, -712, d/2, legWidth - 9, 365, 92, 8, 2, legs);
    slab(group, x, -734, d/2, legWidth + 6, 36, d * .89, 14, 5, legs);
    for (const z of [d * .16, d * .84])
      slab(group, x, -742, z, legWidth - 12, 8, Math.min(65,d * .2), 9, 1.6, metal);
  }
}

function monitor(group, model, floor){
  const m = model.pieces.monitor;
  const { w, h, panelH, panelD, stand, face } = m;
  const shell = material(0x2c2c30);
  const rim = material(0x101116);
  const v = ['tripod','fork'].includes(stand.kind);
  const anchor = v ? .23 : .34;
  const plateTop = material(0xffffff, { map: standMap(anchor), specular: 0x242424, shininess: 18 });
  const x = m.x + w / 2, z = stand.y + stand.d * anchor;
  const mid = h + floor - panelH/2;
  plate(group, stand, floor, 4, rim);
  plate(group, stand, floor + 4, 8.2, plateTop);
  const radius = Math.min(53, stand.d * .25, stand.w * (v ? .061 : .28));
  cylinder(group,x, floor + 23,z,radius,23,shell);
  cylinder(group,x, floor + 35,z,radius * .95,2,material(0x39383b));
  const post = Math.min(74,radius * 1.52);
  slab(group,x, floor + 18,z,post,mid - floor + 29,post * .84,12,3,shell);
  slab(group,x,mid - 76,z,post + 3,135,post * .86 + 3,13,3,rim);
  const pivot = face - panelD;
  block(group,x,mid,(pivot + z)/2,post * 1.27,88,Math.abs(pivot - z) + 28,6,shell);

  const backDepth = Math.max(11, panelD - m.sag - 8);
  const segments = m.sag ? 36 : 1;
  function layer(width, height, depth, u, y, front, paint){
    if (!m.sag) {
      block(group,x + u,y,front - depth/2,width,height,depth,Math.min(depth / 2.2, height / 3),paint);
      return;
    }
    const geo = curvePanel(new BoxGeometry(width,height,depth,segments), m, u);
    add(group,geo,paint,x + u,y,front - depth/2);
  }
  layer(w - 48, panelH - 37, backDepth, 0, mid, face - 8, shell);
  layer(w, panelH, 8, 0, mid, face, rim);
  layer(w - 2, 9.5, 2, 0, mid - panelH/2 + 5, face + .9, shell);
  layer(9, 1.65, .8, w * .43, mid - panelH/2 + 4, face + 1.4, new MeshBasicMaterial({ color: 0xc3fddf }));
  const screen = curvePanel(new PlaneGeometry(w - 14,panelH - 20,segments),m);
  const pixels = displayMap(model,(w - 14) / (panelH - 20));
  add(group,screen,new MeshBasicMaterial({ map: pixels }),x,mid + 3,face + .32);
}

// A mat raises anything resting on it. Keep every X/Z value untouched,
// including overlaps. The plan's verdict is always authoritative.
function onPad(pad, item){
  if (!pad || !item) return 0;
  return item.x < pad.x + pad.w && item.x + item.w > pad.x &&
    item.y < pad.y + pad.d && item.y + item.d > pad.y ? pad.h : 0;
}

export function buildDesk(model, finish){
  const group = new Group();
  const { monitor: screen, pad, keyboard: keys, mouse: pointer } = model.pieces;
  table(group,model,finish);
  if (pad) {
    const cloth = material(0xffffff, { map: surfaceMap(model,finish,true), specular: pad.kind === 'glass' ? 0x666881 : 0x080808 });
    slab(group,pad.x + pad.w/2,0,pad.y + pad.d/2,pad.w,pad.h,pad.d,9,.3,cloth);
  }
  if (screen) monitor(group,model,onPad(pad,screen.stand));
  if (keys) keyboard(group,keys,onPad(pad,keys));
  if (pointer) mouse(group,pointer,onPad(pad,pointer));
  return group;
}

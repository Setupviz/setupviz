import {
  BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute,
  InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { add, material, slab } from './geometry.js';
import { texture } from './textures.js';

// Use the actual case footprint and height. The key arrangement is illustrative.
const layout = [
  'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 vol del',
  '~ 1 2 3 4 5 6 7 8 9 0 - = back:2',
  'tab:1.5 Q W E R T Y U I O P [ ] |:1.5',
  'caps:1.75 A S D F G H J K L ; ’ enter:2.25',
  'shift:2.25 Z X C V B N M , . / shift:2.75',
  'ctrl:1.25 fn:1.25 alt:1.25 space:6.25 alt:1.25 fn:1.25 ctrl:1.25 opt:1.25',
];
const compact = ['ins','del','home','pgup','↑','→'];
const cursor = ['prt scr pause','ins home pgup','del end pgdn','_ _ _','_ ↑ _','← ↓ →'];
const number = ['_ _ _ _','num / * -','7 8 9 +','4 5 6 +','1 2 3 ↵','0:2 . ↵'];

function keycaps(k){
  const tiny = k.d < 111 || k.id === 'hv3m';
  const full = k.w > 390 || k.id === 'wave-keys';
  const arrows = full || (k.w > 348 && k.id !== 'asx85');
  const rows = tiny ? layout.slice(1) : layout;
  const w = (k.w - 12) / (arrows ? (full ? 22.7 : 18.4) : (tiny ? 15 : 16));
  const h = Math.min(k.d - 11, w * rows.length * 1.13) / rows.length;
  const keys = [];
  rows.forEach((row, j) => {
    let x = 6;
    const run = line => {
      for (const token of line.split(' ')) {
        const [label, count] = token.split(':');
        const span = w * (Number(count) || 1);
        if (label !== '_') keys.push({
          label: tiny && !j && x === 6 ? 'esc' : label,
          x: x + span / 2, z: 5 + h * (j + .5), w: span - 1.8, d: h - 1.8, row: j,
        });
        x += span;
      }
    };
    run(row);
    if (arrows) { x += .4 * w; run(cursor[j]); }
    else if (!tiny) run(compact[j]);
    if (full) { x += .3 * w; run(number[j]); }
  });
  return keys;
}

export function keyboard(group, k, floor){
  const { w, d, h } = k;
  const x = k.x + w / 2, z = k.y + d / 2;
  const dark = material(0x202126);
  slab(group, x, floor, z, w, h * .42, d, 7, 1.5, dark);
  slab(group, x, floor + h * .29, z, w, h * .24, d, 7, 1, material(0x9a9ba1));
  slab(group, x, floor + h * .52, z, w - 4, h * .08, d - 4, 6, .3, dark);
  const keys = keycaps(k);
  const round = k.id === 'k380s';
  const geo = round ? new CylinderGeometry(.5,.5,1,16) : new RoundedBoxGeometry(1,1,1,1,.12);
  const caps = new InstancedMesh(geo, material(0xffffff), keys.length);
  const matrix = new Matrix4();
  keys.forEach(({label, row, x, z, w, d}, i) => {
    matrix.makeScale(w, h * .42, d);
    matrix.setPosition(k.x + x, floor + .79 * h, k.y + z);
    caps.setMatrixAt(i, matrix);
    caps.setColorAt(i, new Color(label === 'esc' ? 0xff4327 :
      !row || label.length > 1 ? 0x3c3e44 : 0x60636b));
  });
  group.add(caps);
  const legends = texture(1024, 1024 * d / w, (ctx, width, height) => {
    ctx.scale(width / w, height / d);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#eeeef1';
    for (const key of keys) {
      if (key.label === 'space') continue;
      ctx.font = '500 ' + (key.label.length > 1 ? 4.5 : 6.2) + 'px sans-serif';
      ctx.fillText(key.label, key.x, key.z, key.w - 3);
    }
  });
  const type = new MeshBasicMaterial({ map: legends, transparent: true, depthWrite: false });
  add(group, new PlaneGeometry(w,d), type, x, floor + h + .08, z).rotation.x = -Math.PI / 2;
}

// A sequence of oval sections, narrower at the grip, with a higher palm rest.
// The split and wheel follow the same surface as the shell.
export function mouse(group, m, floor){
  const x = m.x + m.w / 2;
  const dark = material(0x26282d);
  const section = t => {
    const s = Math.max(0, Math.sin(t * Math.PI));
    const waist = 1 - .088 * Math.exp(-(((t - .48) / .16) ** 2));
    return { width: m.w * .539 * s ** .25 * waist, height: m.h * .95 * s ** .41 * (1 + .38 * (t - .55)) };
  };
  const ring = 40, length = 42;
  const vertices = [], faces = [];
  const power = (s,n) => Math.sign(s) * Math.pow(Math.abs(s), n);
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const { width, height } = section(t);
    for (let j = 0; j < ring; j++) {
      const a = Math.PI * 2 * j / ring;
      const s = Math.sin(a);
      vertices.push(width * power(Math.cos(a),.74), height * (.415 + (s < 0 ? .4 : .585) * power(s,.77)), m.d * t);
      if (i === length) continue;
      const p = i * ring + j, q = i * ring + (j + 1) % ring;
      faces.push(p,q,p + ring, q,q + ring,p + ring);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new Vector3());
  geo.scale(m.w / size.x, m.h / size.y, 1);
  add(group, geo, material(0xe6e6e4, { shininess: 55 }), x, floor, m.y);
  const point = (t, h) => {
    const { width, height } = section(t);
    return new Vector3(width * h * m.w / size.x, height * (.415 + .585 * (1 - Math.abs(h) ** (2 / .74)) ** .385) * m.h / size.y, m.d * t);
  };
  function seam(samples, radius){
    const line = new CatmullRomCurve3(Array.from({ length: 25 }, (_,i) => samples(i / 24)));
    add(group, new TubeGeometry(line, 32, radius, 6), dark, x, floor, m.y);
  }
  seam(k => point(.007 + .46 * k, 0), .5);
  seam(k => point(.467 - .043 * (2*k - 1) ** 2, 1.96*k - .98), .38);
  const r = Math.min(10.5, m.h * .29);
  const center = point(.28,0);
  const wheel = new CylinderGeometry(r,r,m.w * .122,32);
  add(group, wheel, dark, x, floor + center.y - r * .45, m.y + center.z).rotation.z = Math.PI / 2;
}

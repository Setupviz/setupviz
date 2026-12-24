// Small, local, procedural textures. Bake contact shadows once per layout,
// not on every orbit frame. Canvas coordinates are the same mm as the plan.
import { CanvasTexture, SRGBColorSpace } from 'three';

export function texture(width, height, draw){
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext('2d');
  draw(context, canvas.width, canvas.height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function rect(ctx, item, radius){
  ctx.beginPath();
  ctx.roundRect(item.x, item.y, item.w, item.d, radius);
}

function polygon(ctx, points){
  ctx.beginPath();
  points.forEach(([x,y]) => ctx.lineTo(x,y));
  ctx.closePath();
}

export const finishes = { ash: '#e5bfa2', walnut: '#805035', white: '#eae9e6', black: '#303035' };

function grain(ctx, w, h){
  // A deterministic grain keeps the boards fixed when a product changes.
  let seed = 61;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let i = 0; i < h * 1.3; i++) {
    const y = h * rand(), x = w * (rand() * 1.65 - 1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + w * .3, y + rand() * 8, x + w * .52, y - 8 * rand(), x + w, y + rand() * 3);
    ctx.lineWidth = .25 + 2 * rand();
    ctx.strokeStyle = rand() < .52 ? 'rgba(255,232,206,.066)' : 'rgba(63,24,8,.039)';
    ctx.stroke();
  }
}

function shadows(ctx, scale, { monitor, keyboard, pad, mouse }, mat){
  const cast = (blur, offset, color) => {
    ctx.shadowColor = color;
    ctx.shadowOffsetX = offset * scale * .4;
    ctx.shadowOffsetY = offset * scale;
    ctx.shadowBlur = blur * scale;
    ctx.fillStyle = '#120f10';
    ctx.fill();
  };
  if (monitor) {
    const mid = monitor.x + monitor.w / 2;
    ctx.save();
    ctx.translate(mid, monitor.face - 76);
    ctx.scale(monitor.w * .62, 211);
    const diffuse = ctx.createRadialGradient(0,0,.03,0,0,1);
    diffuse.addColorStop(0,'rgba(38,23,15,.19)');
    diffuse.addColorStop(1,'rgba(38,23,15,0)');
    ctx.fillStyle = diffuse;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
    polygon(ctx, monitor.stand.points);
    cast(31, -3, 'rgba(32,18,12,.22)');
    cast(9, 3, 'rgba(18,13,13,.64)');
  }
  if (pad && !mat) {
    rect(ctx, pad, 9);
    cast(3, pad.h * .55, 'rgba(30,20,12,.32)');
  }
  if (keyboard) {
    rect(ctx, keyboard, 7);
    cast(23, 7, 'rgba(39,23,16,.33)');
    cast(5, 2, 'rgba(17,13,13,.58)');
  }
  if (mouse) {
    ctx.beginPath();
    ctx.ellipse(mouse.x + mouse.w / 2, mouse.y + mouse.d / 2, mouse.w * .43, mouse.d * .44, 0, 0, Math.PI * 2);
    cast(31, 6, 'rgba(13,12,16,.59)');
    cast(7, 3, 'rgba(15,14,21,.72)');
  }
}

export function surfaceMap(model, finish, mat = false){
  const { w, d, x = 0, y = 0, kind } = mat ? model.pieces.pad : model.desk;
  const max = mat ? 884 : 1536;
  const scale = Math.min(2.5, max / Math.max(w, d));
  return texture(w * scale, d * scale, (ctx, width, height) => {
    ctx.fillStyle = mat ? (kind === 'glass' ? '#303943' : '#414147') : finishes[finish];
    ctx.fillRect(0, 0, width, height);
    if (!mat && ['ash','walnut'].includes(finish)) grain(ctx, width, height);
    const glow = ctx.createLinearGradient(width * .2, 0, width * .8, height);
    glow.addColorStop(0, mat ? '#ffffff22' : '#ffffff19');
    glow.addColorStop(1, '#130f0b0d');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.scale(width / w, height / d);
    if (mat) {
      ctx.strokeStyle = '#ffffff35';
      ctx.lineWidth = .85;
      if (kind !== 'glass') ctx.setLineDash([1.5, 1]);
      rect(ctx, { x: 2, y: 2, w: w - 4, d: d - 4 }, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const radius of [4, 7]) {
        ctx.beginPath();
        ctx.arc(w - 18, d - 17, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.translate(-x, -y);
    shadows(ctx, scale, model.pieces, mat);
  });
}

// Broad softbox reflection and contact shadow on the satin stand.
export function standMap(anchor){
  return texture(300, 260, (ctx,w,h) => {
    const bands = ctx.createLinearGradient(0,0,w,-20);
    [[0,'#6c6b6a'],[.32,'#474647'],[.5,'#272629'],[.7,'#525153'],[1,'#767574']].forEach(
      ([t,color]) => bands.addColorStop(t,color));
    ctx.fillStyle = bands;
    ctx.fillRect(0,0,w,h);
    const y = h * anchor;
    const shade = ctx.createRadialGradient(w/2,y,26,w/2,y,103);
    shade.addColorStop(0,'#080708');
    shade.addColorStop(.5,'#09090b88');
    shade.addColorStop(1,'#11111100');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,w,h);
  });
}

// The monitor in the film shows the desk itself. Redraw that plan for each
// visitor, including the selected stand and any fit warnings.
export function displayMap({ desk, pieces }, ratio){
  return texture(1024, 1024 / ratio, (ctx, width, height) => {
    const screen = ctx.createLinearGradient(0, 0, width * .65, height);
    screen.addColorStop(0, '#25262b');
    screen.addColorStop(.6, '#111216');
    screen.addColorStop(1, '#0d0e10');
    ctx.fillStyle = screen;
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min(width * .95 / desk.w, height * .91 / desk.d);
    ctx.translate((width - scale * desk.w) / 2, (height - scale * desk.d) / 2);
    ctx.scale(scale, scale);
    const fill = (color, level = 0) => {
      ctx.lineWidth = (level ? 4 : 1.6) / scale;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ['#ffffff56', '#f5c542', '#ff6b5b'][level];
      ctx.stroke();
    };
    rect(ctx, { ...desk, x: 0, y: 0 }, 18);
    fill('#16171a');
    ctx.clip();
    ctx.fillStyle = '#38383a';
    for (let i = 14; i < desk.w; i += 28)
      for (let j = 14; j < desk.d; j += 28) ctx.fillRect(i, j, 2, 2);
    const { monitor: m, pad, keyboard: k, mouse } = pieces;
    if (pad) {
      rect(ctx, pad, 9);
      fill('#28292d', pad.level);
    }
    if (m) {
      polygon(ctx, m.stand.points);
      fill('#5b6067', m.level);
      ctx.fillStyle = '#747982';
      ctx.fillRect(m.x + m.w / 2 - 13, m.stand.y + m.stand.d * .2, 26, m.stand.d / 2);
      ctx.beginPath();
      ctx.moveTo(m.x, m.face);
      ctx.quadraticCurveTo(m.x + m.w / 2, m.face - m.sag * 2, m.x + m.w, m.face);
      ctx.quadraticCurveTo(m.x + m.w / 2, m.face - m.panelD * 2, m.x, m.face);
      fill('#34383e', m.level);
    }
    if (k) {
      rect(ctx, k, 8);
      fill('#252930', k.level);
      const cols = Math.round(k.w / 19);
      const a = (k.w - 7) / cols, b = (k.d - 7) / 6;
      for (let j = 0; j < 6; j++) for (let i = 0; i < cols; i++) {
        const span = j === 5 && i === 4 ? 6 : 1;
        ctx.fillStyle = j === 0 || j === 5 ? '#a0a9b3' : '#79828d';
        ctx.beginPath();
        ctx.roundRect(k.x + 5 + i * a, k.y + 5 + j * b, a * span - 3, b - 3, 3);
        ctx.fill();
        i += span - 1;
      }
    }
    if (mouse) {
      const x = mouse.x + mouse.w / 2;
      ctx.beginPath();
      ctx.ellipse(x, mouse.y + mouse.d / 2, mouse.w / 2, mouse.d / 2, 0, 0, Math.PI * 2);
      fill('#dedfe3', mouse.level);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#707379';
      ctx.beginPath();
      ctx.moveTo(x, mouse.y);
      ctx.lineTo(x,mouse.y + mouse.d * .43);
      ctx.moveTo(x - mouse.w * .49,mouse.y + mouse.d * .37);
      ctx.quadraticCurveTo(x,mouse.y + mouse.d * .49,x + mouse.w * .49,mouse.y + mouse.d * .37);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(x - 5, mouse.y + mouse.d * .14, 10, mouse.d * .22, 5);
      fill('#595e64');
    }
  });
}

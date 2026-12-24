import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Mesh, MeshPhongMaterial, Shape, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Source coordinates are mm from the back-left. In Three, Y is vertical and
// Z is the depth toward the person at the desk. Slabs start at their bottom.
export function material(color, options){
  return new MeshPhongMaterial({ color, specular: 0x222222, shininess: 27, ...options });
}

export function add(group, geometry, paint, x, y, z){
  const mesh = new Mesh(geometry, paint);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

export function block(group, x, y, z, w, h, d, r, paint){
  const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d);
  return add(group, geo, paint, x, y, z);
}

export function cylinder(group, x, y, z, radius, h, paint){
  return add(group, new CylinderGeometry(radius, radius, h, 40), paint, x, y, z);
}

function extrude(shape, h, edge){
  const geo = new ExtrudeGeometry(shape, {
    depth: h - 2 * edge, bevelEnabled: edge > 0, bevelSize: edge,
    bevelThickness: edge, bevelSegments: 3, curveSegments: 5,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, edge, 0);
  return geo;
}

export function plate(group, stand, y, h, paint){
  const shape = new Shape();
  stand.points.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z));
  shape.closePath();
  const geo = extrude(shape, h, 0);
  if (paint.map) {
    const { uv, position } = geo.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, (position.getX(i) - stand.x) / stand.w, 1 - (position.getZ(i) - stand.y) / stand.d);
  }
  return add(group, geo, paint, 0, y, 0);
}

export function slab(group, x, y, z, w, h, d, radius, edge, paint){
  const a = w / 2 - edge, b = d / 2 - edge, r = Math.min(a, b, radius - edge);
  const outline = new Shape();
  outline.moveTo(-a + r, -b);
  outline.lineTo(a - r, -b);
  outline.quadraticCurveTo(a, -b, a, -b + r);
  outline.lineTo(a,b - r);
  outline.quadraticCurveTo(a,b,a - r,b);
  outline.lineTo(-a + r,b);
  outline.quadraticCurveTo(-a,b,-a,b - r);
  outline.lineTo(-a,-b + r);
  outline.quadraticCurveTo(-a,-b,-a + r,-b);
  const geo = extrude(outline, h, edge);
  if (paint.map) {
    const { uv, position } = geo.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, .5 + position.getX(i) / w, .5 - position.getZ(i) / d);
  }
  return add(group, geo, paint, x, y, z);
}

// Same quadratic sag that the plan uses, applied to the screen and its housing.
export function curvePanel(geometry, monitor, offset = 0){
  if (!monitor.sag) return geometry;
  const { position, normal } = geometry.attributes, n = new Vector3();
  const k = 4 * monitor.sag / monitor.w ** 2;
  for (let i = 0; i < position.count; i++) {
    const x = offset + position.getX(i);
    position.setZ(i, position.getZ(i) + x * x * k - monitor.sag);
    n.fromBufferAttribute(normal, i);
    n.x -= n.z * 2 * k * x;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

export function clearMeshes(group){
  const paints = new Set(), shapes = new Set();
  group.traverse(object => {
    if (object.isInstancedMesh) object.dispose();
    if (object.geometry) shapes.add(object.geometry);
    if (object.material) paints.add(object.material);
  });
  group.clear();
  shapes.forEach(shape => shape.dispose());
  paints.forEach(paint => { paint.map?.dispose(); paint.dispose(); });
}

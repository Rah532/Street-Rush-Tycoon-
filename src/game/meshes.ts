import {
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  CanvasTexture,
  type BufferGeometry,
  type Material,
} from 'three';
import type { BodyClass, HazardKind, PickupKind, TrafficKind, VehicleDef } from './types';

const boxGeo = new BoxGeometry(1, 1, 1);
const cylGeo = new CylinderGeometry(1, 1, 1, 8);
const coneGeo = new ConeGeometry(1, 1, 6);
const sphereGeo = new SphereGeometry(1, 10, 8);
const ringGeo = new CircleGeometry(1, 18);
const blobGeo = new CircleGeometry(1, 12);

const lambertCache = new Map<string, MeshLambertMaterial>();
const phongCache = new Map<string, MeshPhongMaterial>();
const basicCache = new Map<string, MeshBasicMaterial>();

export function cssColor(value: string): Color {
  const color = new Color();
  try {
    color.setStyle(value);
  } catch {
    color.set('#ffffff');
  }
  return color;
}

function lambert(color: string, emissive = '#000000', intensity = 0): MeshLambertMaterial {
  const key = `${color}|${emissive}|${intensity}`;
  let mat = lambertCache.get(key);
  if (!mat) {
    mat = new MeshLambertMaterial({
      color: cssColor(color),
      emissive: cssColor(emissive),
      emissiveIntensity: intensity,
      flatShading: true,
    });
    lambertCache.set(key, mat);
  }
  return mat;
}

function phong(color: string, emissive = '#000000', intensity = 0): MeshPhongMaterial {
  const key = `${color}|${emissive}|${intensity}`;
  let mat = phongCache.get(key);
  if (!mat) {
    mat = new MeshPhongMaterial({
      color: cssColor(color),
      emissive: cssColor(emissive),
      emissiveIntensity: intensity,
      specular: cssColor('#fff6d8'),
      shininess: 72,
      flatShading: false,
    });
    phongCache.set(key, mat);
  }
  return mat;
}

function basic(color: string, opacity = 1): MeshBasicMaterial {
  const key = `${color}|${opacity}`;
  let mat = basicCache.get(key);
  if (!mat) {
    mat = new MeshBasicMaterial({
      color: cssColor(color),
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    basicCache.set(key, mat);
  }
  return mat;
}

function mesh(geo: BufferGeometry, mat: Material, x: number, y: number, z: number, sx: number, sy: number, sz: number): Mesh {
  const item = new Mesh(geo, mat);
  item.position.set(x, y, z);
  item.scale.set(sx, sy, sz);
  return item;
}

function addBox(
  group: Group,
  color: string,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  emissive = '#000000',
  intensity = 0,
): Mesh {
  const glossy = group.userData.glossy === true;
  const item = mesh(boxGeo, glossy ? phong(color, emissive, intensity) : lambert(color, emissive, intensity), x, y, z, sx, sy, sz);
  group.add(item);
  return item;
}

function addCyl(
  group: Group,
  color: string,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  rotZ = Math.PI / 2,
): Mesh {
  const item = mesh(cylGeo, lambert(color), x, y, z, radius, height, radius);
  item.rotation.z = rotZ;
  group.add(item);
  return item;
}

function addWheel(group: Group, x: number, y: number, z: number, radius: number, width: number): void {
  const wheel = new Group();
  wheel.name = 'wheel';
  wheel.position.set(x, y, z);
  const tire = mesh(cylGeo, lambert('#1b1b1f'), 0, 0, 0, radius, width, radius);
  tire.rotation.z = Math.PI / 2;
  const hub = mesh(cylGeo, lambert('#e9eef2'), 0, 0, 0, radius * 0.42, width + 0.02, radius * 0.42);
  hub.rotation.z = Math.PI / 2;
  wheel.add(tire, hub);
  group.add(wheel);
}

export function makeBlobShadow(width: number, depth: number): Mesh {
  const shadow = new Mesh(blobGeo, basic('#000000', 0.38));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(width * 1.08, depth * 1.08, 1);
  shadow.position.y = 0.025;
  shadow.name = 'shadow';
  return shadow;
}

export function makeGlowRing(color: string, radius: number): Mesh {
  const ring = new Mesh(ringGeo, basic(color, 0.55));
  ring.rotation.x = -Math.PI / 2;
  ring.scale.set(radius, radius, 1);
  ring.position.y = 0.05;
  return ring;
}

interface BodySpec {
  length: number;
  width: number;
  height: number;
  cabin: number;
  hood: number;
  ride: number;
}

function specFor(body: BodyClass): BodySpec {
  if (body === 'scooter') return { length: 1.55, width: 0.62, height: 0.42, cabin: 0.2, hood: 0.2, ride: 0.28 };
  if (body === 'starter') return { length: 2.35, width: 1.28, height: 0.52, cabin: 0.58, hood: 0.42, ride: 0.32 };
  if (body === 'hatch') return { length: 2.55, width: 1.36, height: 0.54, cabin: 0.62, hood: 0.4, ride: 0.32 };
  if (body === 'coupe') return { length: 2.75, width: 1.42, height: 0.46, cabin: 0.46, hood: 0.55, ride: 0.28 };
  if (body === 'muscle') return { length: 3.05, width: 1.58, height: 0.5, cabin: 0.48, hood: 0.78, ride: 0.3 };
  if (body === 'sport') return { length: 2.95, width: 1.52, height: 0.4, cabin: 0.38, hood: 0.7, ride: 0.24 };
  if (body === 'legend') return { length: 3.28, width: 1.66, height: 0.34, cabin: 0.28, hood: 0.9, ride: 0.2 };
  return { length: 3.15, width: 1.62, height: 0.36, cabin: 0.32, hood: 0.82, ride: 0.22 };
}

export function makePlayerVehicle(vehicle: VehicleDef): Group {
  const group = new Group();
  group.name = 'player';
  group.userData.glossy = true;
  const body = new Group();
  body.name = 'body';
  group.add(body);
  if (vehicle.body === 'scooter') buildScooter(body, vehicle.color, vehicle.accent);
  else buildCar(body, vehicle.body, vehicle.color, vehicle.accent, vehicle.spoiler);
  const spec = specFor(vehicle.body);
  group.add(makeBlobShadow(spec.width * 0.72, spec.length * 0.48));
  const flame = mesh(coneGeo, basic(vehicle.accent, 0.9), 0, spec.ride * 0.4, spec.length * 0.58, 0.16, 0.55, 0.16);
  flame.rotation.x = Math.PI / 2;
  flame.name = 'trail';
  flame.visible = false;
  group.add(flame);
  const fever = mesh(coneGeo, basic('#ff9f1c', 0.92), 0, 0.28, spec.length * 0.72, 0.28, 1.15, 0.28);
  fever.rotation.x = Math.PI / 2;
  fever.name = 'feverTrail';
  fever.visible = false;
  group.add(fever);
  return group;
}

export function makeTrafficVehicle(kind: TrafficKind, hue: number): Group {
  const group = new Group();
  group.userData.glossy = false;
  const body = new Group();
  body.name = 'body';
  group.add(body);
  const color = `hsl(${Math.round(hue)} 72% 48%)`;
  const accent = `hsl(${Math.round(hue)} 70% 72%)`;
  if (kind === 'scooter') {
    buildScooter(body, color, accent);
    group.add(makeBlobShadow(0.55, 0.85));
    return group;
  }
  if (kind === 'boost') {
    buildScooter(body, '#b6ff3b', '#eaff9a', true);
    group.add(makeBlobShadow(0.55, 0.85));
    const glow = makeGlowRing('#b6ff3b', 1.05);
    glow.name = 'boostGlow';
    group.add(glow);
    const halo = new Mesh(ringGeo, basic('#d8ff7a', 0.28));
    halo.rotation.x = -Math.PI / 2;
    halo.scale.set(1.45, 1.45, 1);
    halo.position.y = 0.04;
    halo.name = 'boostHalo';
    group.add(halo);
    group.add(makeBoostMarker());
    return group;
  }
  if (kind === 'van') {
    buildVan(body, color, accent);
    group.add(makeBlobShadow(0.95, 1.45));
    return group;
  }
  if (kind === 'bus') {
    buildTruck(body, color, accent);
    group.add(makeBlobShadow(1.05, 1.7));
    return group;
  }
  const taxi = hue > 42 && hue < 68;
  if (taxi) buildTaxi(body);
  else buildCar(body, 'coupe', color, accent, false);
  group.add(makeBlobShadow(0.85, 1.25));
  return group;
}

function buildScooter(group: Group, color: string, accent: string, glow = false): void {
  const emit = glow ? '#7CFF2A' : '#000000';
  const power = glow ? 0.7 : 0;
  addBox(group, color, 0, 0.42, 0.05, 0.42, 0.22, 1.15, emit, power);
  addBox(group, accent, 0, 0.62, -0.18, 0.36, 0.18, 0.42, emit, power * 0.7);
  addBox(group, '#264653', 0, 0.78, -0.42, 0.08, 0.42, 0.08);
  addBox(group, '#1d3557', 0, 1.02, -0.42, 0.42, 0.06, 0.08);
  addBox(group, '#f1c27d', 0, 1.18, 0.02, 0.28, 0.28, 0.28);
  addBox(group, glow ? '#d8ff7a' : '#1d3557', 0, 1.36, 0.02, 0.32, 0.16, 0.32, glow ? '#b6ff3b' : '#000000', glow ? 0.45 : 0);
  addBox(group, color, 0, 0.78, 0.18, 0.34, 0.28, 0.38, emit, power);
  addWheel(group, 0, 0.28, -0.52, 0.26, 0.12);
  addWheel(group, 0, 0.28, 0.52, 0.26, 0.12);
  addBox(group, '#fff3bf', 0, 0.58, -0.62, 0.18, 0.1, 0.08, '#ffe066', 1.1);
  addBox(group, '#ff4d4d', 0, 0.5, 0.62, 0.16, 0.08, 0.06, '#ff4d4d', 0.8);
}

function makeBoostMarker(): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(8, 28, 12, 0.88)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(8, 8, 240, 56, 16);
    else ctx.rect(8, 8, 240, 56);
    ctx.fill();
    ctx.strokeStyle = '#b6ff3b';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#b6ff3b';
    ctx.font = 'bold 36px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOST', 128, 38);
  }
  const tex = new CanvasTexture(canvas);
  tex.needsUpdate = true;
  const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.55, 0.44, 1);
  sprite.position.set(0, 1.92, 0);
  sprite.name = 'boostMark';
  return sprite;
}

function buildCar(group: Group, body: BodyClass, color: string, accent: string, spoiler: boolean): void {
  const spec = specFor(body);
  const y = spec.ride + spec.height * 0.5;
  addBox(group, color, 0, y, 0, spec.width, spec.height, spec.length);
  addBox(group, shadeHex(color, -18), 0, spec.ride + 0.08, 0, spec.width * 1.02, 0.12, spec.length * 0.96);
  const cabinZ = body === 'muscle' || body === 'sport' || body === 'hyper' || body === 'legend' ? 0.18 : 0.08;
  addBox(group, shadeHex(color, 16), 0, y + spec.height * 0.5 + spec.cabin * 0.42, cabinZ, spec.width * 0.78, spec.cabin, spec.length * 0.42);
  addBox(group, '#9ad7ff', 0, y + spec.height * 0.5 + spec.cabin * 0.38, cabinZ - spec.length * 0.16, spec.width * 0.7, spec.cabin * 0.62, 0.06, '#9ad7ff', 0.25);
  addBox(group, '#7ec8e3', 0, y + spec.height * 0.42, -spec.length * 0.18, spec.width * 0.72, spec.cabin * 0.45, 0.05, '#bde0fe', 0.2);
  const wheelY = spec.ride * 0.72;
  const wx = spec.width * 0.52;
  const wz = spec.length * 0.32;
  addWheel(group, -wx, wheelY, -wz, spec.ride * 0.78, 0.18);
  addWheel(group, wx, wheelY, -wz, spec.ride * 0.78, 0.18);
  addWheel(group, -wx, wheelY, wz, spec.ride * 0.78, 0.18);
  addWheel(group, wx, wheelY, wz, spec.ride * 0.78, 0.18);
  addBox(group, '#fff3bf', -spec.width * 0.32, y, -spec.length * 0.5, 0.22, 0.12, 0.08, '#ffe066', 1.15);
  addBox(group, '#fff3bf', spec.width * 0.32, y, -spec.length * 0.5, 0.22, 0.12, 0.08, '#ffe066', 1.15);
  addBox(group, '#ff4d4d', -spec.width * 0.32, y, spec.length * 0.5, 0.22, 0.1, 0.07, '#ff4d4d', 0.85);
  addBox(group, '#ff4d4d', spec.width * 0.32, y, spec.length * 0.5, 0.22, 0.1, 0.07, '#ff4d4d', 0.85);
  if (spoiler) {
    addBox(group, accent, 0, y + spec.height * 0.55 + spec.cabin * 0.2, spec.length * 0.42, spec.width * 0.72, 0.06, 0.18);
    addBox(group, accent, -spec.width * 0.28, y + spec.height * 0.35, spec.length * 0.42, 0.06, 0.22, 0.08);
    addBox(group, accent, spec.width * 0.28, y + spec.height * 0.35, spec.length * 0.42, 0.06, 0.22, 0.08);
  }
}

function buildTaxi(group: Group): void {
  buildCar(group, 'hatch', '#ffd166', '#fff3bf', false);
  addBox(group, '#1b1b1f', 0, 1.18, 0.05, 0.42, 0.16, 0.28);
  addBox(group, '#ffe066', 0, 1.18, 0.05, 0.28, 0.1, 0.18, '#ffe066', 0.6);
}

function buildVan(group: Group, color: string, accent: string): void {
  addBox(group, color, 0, 0.78, 0.08, 1.55, 1.15, 2.85);
  addBox(group, shadeHex(color, -16), 0, 0.28, 0.08, 1.58, 0.16, 2.8);
  addBox(group, '#9ad7ff', 0, 1.05, -1.18, 1.28, 0.55, 0.08, '#9ad7ff', 0.22);
  addBox(group, accent, 0, 1.38, 0.2, 1.4, 0.08, 2.2);
  addWheel(group, -0.82, 0.32, -0.9, 0.32, 0.2);
  addWheel(group, 0.82, 0.32, -0.9, 0.32, 0.2);
  addWheel(group, -0.82, 0.32, 0.95, 0.32, 0.2);
  addWheel(group, 0.82, 0.32, 0.95, 0.32, 0.2);
  addBox(group, '#fff3bf', -0.48, 0.62, -1.42, 0.26, 0.14, 0.08, '#ffe066', 1.1);
  addBox(group, '#fff3bf', 0.48, 0.62, -1.42, 0.26, 0.14, 0.08, '#ffe066', 1.1);
  addBox(group, '#ff4d4d', -0.5, 0.7, 1.5, 0.24, 0.16, 0.07, '#ff4d4d', 0.8);
  addBox(group, '#ff4d4d', 0.5, 0.7, 1.5, 0.24, 0.16, 0.07, '#ff4d4d', 0.8);
}

function buildTruck(group: Group, color: string, accent: string): void {
  addBox(group, color, 0, 0.72, -1.05, 1.5, 0.95, 1.15);
  addBox(group, '#9ad7ff', 0, 0.95, -1.55, 1.22, 0.48, 0.08, '#9ad7ff', 0.22);
  addBox(group, accent, 0, 1.15, 0.55, 1.62, 1.55, 2.15);
  addBox(group, shadeHex(accent, -20), 0, 0.32, 0.1, 1.68, 0.18, 3.3);
  addWheel(group, -0.86, 0.34, -1.15, 0.34, 0.22);
  addWheel(group, 0.86, 0.34, -1.15, 0.34, 0.22);
  addWheel(group, -0.86, 0.34, 1.15, 0.34, 0.22);
  addWheel(group, 0.86, 0.34, 1.15, 0.34, 0.22);
  addBox(group, '#fff3bf', -0.46, 0.58, -1.64, 0.26, 0.14, 0.08, '#ffe066', 1.1);
  addBox(group, '#fff3bf', 0.46, 0.58, -1.64, 0.26, 0.14, 0.08, '#ffe066', 1.1);
  addBox(group, '#ff4d4d', -0.52, 0.7, 1.64, 0.24, 0.16, 0.07, '#ff4d4d', 0.8);
  addBox(group, '#ff4d4d', 0.52, 0.7, 1.64, 0.24, 0.16, 0.07, '#ff4d4d', 0.8);
}

export function makePickup(kind: PickupKind): Group {
  const group = new Group();
  const glow = pickupColor(kind);
  group.add(makeGlowRing(glow, kind === 'coin' ? 0.72 : 0.88));
  const halo = new Mesh(ringGeo, basic(glow, 0.22));
  halo.rotation.x = -Math.PI / 2;
  halo.scale.set(1.25, 1.25, 1);
  halo.position.y = 0.04;
  halo.name = 'halo';
  group.add(halo);
  if (kind === 'coin') {
    const coin = mesh(cylGeo, lambert('#ffd166', '#ffd166', 0.55), 0, 0.72, 0, 0.38, 0.08, 0.38);
    coin.rotation.z = Math.PI / 2;
    coin.name = 'body';
    group.add(coin);
  } else if (kind === 'parcel') {
    const box = addBox(group, '#e9c46a', 0, 0.62, 0, 0.7, 0.55, 0.7, '#f4a261', 0.25);
    box.name = 'body';
    addBox(group, '#bc6c25', 0, 0.62, 0, 0.74, 0.08, 0.12);
    addBox(group, '#bc6c25', 0, 0.62, 0, 0.12, 0.08, 0.74);
  } else {
    const orb = mesh(sphereGeo, lambert(glow, glow, 0.85), 0, 0.78, 0, 0.38, 0.38, 0.38);
    orb.name = 'body';
    group.add(orb);
    addBox(group, '#102027', 0, 0.78, 0.28, 0.28, 0.18, 0.06);
  }
  return group;
}

export function makeHazard(kind: HazardKind): Group {
  const group = new Group();
  group.add(makeBlobShadow(0.55, 0.55));
  if (kind === 'cone') {
    const cone = mesh(coneGeo, lambert('#ff6b35', '#ff6b35', 0.2), 0, 0.42, 0, 0.28, 0.72, 0.28);
    group.add(cone);
    addBox(group, '#fff8e7', 0, 0.38, 0, 0.32, 0.08, 0.32);
    addBox(group, '#1b1b1f', 0, 0.06, 0, 0.42, 0.08, 0.42);
  } else if (kind === 'oil') {
    const slick = new Mesh(ringGeo, basic('#14141c', 0.78));
    slick.rotation.x = -Math.PI / 2;
    slick.scale.set(0.85, 0.55, 1);
    slick.position.y = 0.04;
    group.add(slick);
    const shine = new Mesh(ringGeo, basic('#80ffdb', 0.28));
    shine.rotation.x = -Math.PI / 2;
    shine.scale.set(0.28, 0.16, 1);
    shine.position.set(-0.12, 0.05, 0.04);
    group.add(shine);
  } else {
    addBox(group, '#e9ecef', 0, 0.38, 0, 1.7, 0.55, 0.28);
    addBox(group, '#ef476f', -0.52, 0.38, 0, 0.38, 0.57, 0.3);
    addBox(group, '#ef476f', 0.52, 0.38, 0, 0.38, 0.57, 0.3);
    addBox(group, '#1b1b1f', -0.72, 0.16, 0, 0.12, 0.32, 0.12);
    addBox(group, '#1b1b1f', 0.72, 0.16, 0, 0.12, 0.32, 0.12);
  }
  return group;
}

export function makePalm(foliage: string): Group {
  const group = new Group();
  addCyl(group, '#8d5a2b', 0, 1.15, 0, 0.12, 2.3, 0);
  for (let i = 0; i < 6; i += 1) {
    const leaf = addBox(group, foliage, 0, 2.28, 0, 0.22, 0.08, 1.35);
    const yaw = (i / 6) * Math.PI * 2;
    leaf.rotation.y = yaw;
    leaf.rotation.x = 0.55;
    leaf.position.x = Math.sin(yaw) * 0.55;
    leaf.position.z = Math.cos(yaw) * 0.55;
  }
  addBox(group, '#6b3f1d', 0, 2.28, 0, 0.22, 0.18, 0.22);
  group.add(makeBlobShadow(0.7, 0.7));
  return group;
}

export function makeBuilding(color: string, dark: string, accent: string, windowColor: string, night: boolean, seed: number): Group {
  const group = new Group();
  const w = 2.2 + (seed % 3) * 0.45;
  const d = 2.4 + ((seed * 3) % 3) * 0.35;
  const h = 2.4 + ((seed * 5) % 5) * 0.7 + (night ? 0.8 : 0);
  const body = addBox(group, color, 0, h * 0.5, 0, w, h, d);
  body.name = 'wall';
  addBox(group, dark, w * 0.52, h * 0.5, 0, 0.12, h, d);
  addBox(group, accent, 0, h + 0.12, 0, w * 1.08, 0.18, d * 1.08);
  const winMat = lambert(windowColor, windowColor, night ? 0.85 : 0.2);
  for (let row = 0; row < Math.floor(h / 0.7); row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const win = mesh(boxGeo, winMat, -w * 0.22 + col * w * 0.44, 0.55 + row * 0.7, d * 0.51, 0.32, 0.28, 0.04);
      group.add(win);
    }
  }
  group.add(makeBlobShadow(w * 0.55, d * 0.55));
  return group;
}

export function makeShieldDome(): Mesh {
  const dome = new Mesh(
    sphereGeo,
    new MeshBasicMaterial({
      color: cssColor('#80ffdb'),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  dome.scale.set(1.55, 1.25, 2.05);
  dome.position.y = 0.85;
  dome.name = 'shield';
  return dome;
}

export function pickupColor(kind: PickupKind): string {
  if (kind === 'coin') return '#ffd166';
  if (kind === 'parcel') return '#ffe8a3';
  if (kind === 'shield') return '#80ffdb';
  if (kind === 'magnet') return '#4cc9f0';
  if (kind === 'frenzy') return '#ffd166';
  return '#ff6b35';
}

function shadeHex(hex: string, amt: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  const r = clampByte(((n >> 16) & 255) + amt);
  const g = clampByte(((n >> 8) & 255) + amt);
  const b = clampByte((n & 255) + amt);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v));
}

export function setTrailVisible(group: Group, trail: boolean, fever: boolean, pulse: number): void {
  const trailMesh = group.getObjectByName('trail');
  const feverMesh = group.getObjectByName('feverTrail');
  if (trailMesh) {
    trailMesh.visible = trail || fever;
    trailMesh.scale.set(0.16 + pulse * 0.06, 0.5 + pulse * 0.45, 0.16 + pulse * 0.06);
  }
  if (feverMesh) {
    feverMesh.visible = fever;
    feverMesh.scale.set(0.26 + pulse * 0.1, 1.05 + pulse * 0.7, 0.26 + pulse * 0.1);
  }
}

export function animateVehicle(group: Group, time: number, spin: number): void {
  const body = group.getObjectByName('body');
  if (body) body.position.y = Math.sin(time * 10 + spin) * 0.035;
  const wheels = group.userData.wheels as Group[] | undefined;
  if (wheels) {
    for (const wheel of wheels) wheel.rotation.x = spin;
    return;
  }
  const found: Group[] = [];
  group.traverse((node) => {
    if (node.name === 'wheel') found.push(node as Group);
  });
  group.userData.wheels = found;
  for (const wheel of found) wheel.rotation.x = spin;
}

export function makeGuideCue(): Group {
  const group = new Group();
  group.name = 'guide';
  const mat = new MeshBasicMaterial({ color: cssColor('#ffe066') });
  const left = new Mesh(boxGeo, mat);
  left.scale.set(0.18, 0.18, 0.55);
  left.position.set(-0.16, 0, 0.08);
  left.rotation.z = 0.7;
  const right = new Mesh(boxGeo, mat);
  right.scale.set(0.18, 0.18, 0.55);
  right.position.set(0.16, 0, 0.08);
  right.rotation.z = -0.7;
  const tip = new Mesh(coneGeo, mat);
  tip.scale.set(0.28, 0.42, 0.28);
  tip.rotation.x = Math.PI;
  tip.position.y = -0.28;
  group.add(left, right, tip);
  return group;
}

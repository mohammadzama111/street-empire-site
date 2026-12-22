import * as THREE from 'three';
import { Sky } from './Sky.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const Q = new URLSearchParams(location.search);
const LOW = Q.has('low') || (isTouch && (navigator.hardwareConcurrency || 4) <= 4);

// ---------- deterministic random ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261203);
const rr = (a, b) => a + (b - a) * R();
const pick = (a) => a[Math.floor(R() * a.length)];

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1800);
scene.fog = new THREE.Fog(0xb9cfe6, 140, 900);

// ---------- sky + light ----------
const sky = new Sky(); sky.scale.setScalar(4500); scene.add(sky);
const sun = new THREE.Vector3();
{
  const u = sky.material.uniforms;
  u.turbidity.value = 4; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
  const phi = THREE.MathUtils.degToRad(90 - 38), theta = THREE.MathUtils.degToRad(215);
  sun.setFromSphericalCoords(1, phi, theta); u.sunPosition.value.copy(sun);
}
const dir = new THREE.DirectionalLight(0xfff0d8, 3.2);
dir.castShadow = true;
const SM = LOW ? 1024 : 2048;
dir.shadow.mapSize.set(SM, SM);
Object.assign(dir.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
dir.shadow.bias = -0.0004; dir.shadow.normalBias = 0.6;
scene.add(dir, dir.target);
scene.add(new THREE.HemisphereLight(0xaecbff, 0x6b7a55, 0.7));
{ const pm = new THREE.PMREMGenerator(renderer); const es = new THREE.Scene(); es.add(sky.clone()); scene.environment = pm.fromScene(es, 0, 0.1, 6000).texture; scene.environmentIntensity = 0.3; }

// ---------- procedural textures ----------
function canvasTex(w, h, draw, rep = true, aniso = 4) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso; t.needsUpdate = true; return t;
}
function noise(ctx, w, h, amt, n) { for (let i = 0; i < n; i++) { const v = (Math.random() * 2 - 1) * amt; ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }

const texAsphalt = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a3b3e'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.22, 9000); for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; g.lineTo(x, y); } g.stroke(); } });
const texRoadLines = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8d36a'; g.fillRect(w / 2 - 3, 20, 6, 100); g.fillRect(w / 2 - 3, 148, 6, 100); g.fillStyle = '#f3f3f3'; g.fillRect(14, 0, 4, h); g.fillRect(w - 18, 0, 4, h); });
texRoadLines.format = THREE.RGBAFormat;
const texGrass = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4d6b32'; g.fillRect(0, 0, w, h); for (let i = 0; i < 14000; i++) { const l = 28 + Math.random() * 22; g.fillStyle = `hsl(${85 + Math.random() * 30},${40 + Math.random() * 20}%,${l}%)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3 + Math.random() * 4); } });
const texConcrete = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a9a96'; g.fillRect(0, 0, w, h); noise(g, w, h, .18, 5000); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); });
const texRoof = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#585a5e'; g.fillRect(0, 0, w, h); noise(g, w, h, .2, 1500); });
const texDirt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7d6a52'; g.fillRect(0, 0, w, h); noise(g, w, h, .3, 6000); });

// facade textures: 4 styles (tile = 4 floors x 4 window columns => 16m wide x 14m tall)
const FAC_W = 16, FAC_H = 14;
function facade(wall, win, opt = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h); noise(g, w, h, .12, 3500);
    const cols = 4, rows = 4, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * .2, y = r * rh + rh * .18, ww = cw * .6, hh = rh * .6;
      g.fillStyle = '#20242a'; g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
      const lit = Math.random() < (opt.lit ?? .12);
      const gr = g.createLinearGradient(x, y, x, y + hh);
      if (lit) { gr.addColorStop(0, '#ffe7a8'); gr.addColorStop(1, '#f1b85d'); } else { gr.addColorStop(0, win); gr.addColorStop(1, '#1c2c3c'); }
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x + ww * .45, y); g.lineTo(x + ww * .7, y); g.lineTo(x + ww * .25, y + hh); g.fill();
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4, y + hh + 3, ww + 8, 4);
      if (opt.balcony && r > 0 && c % 2 === 0) { g.fillStyle = 'rgba(30,30,30,.7)'; g.fillRect(x - 5, y + hh - 6, ww + 10, 3); }
    }
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let r = 1; r < rows; r++) g.fillRect(0, r * rh - 2, w, 4);
  });
}
const FACADES = [
  facade('#c9b79c', '#3f6f93', { balcony: 1 }), facade('#b86b4b', '#4d7aa0', { balcony: 1 }), facade('#d9d4c7', '#2f5877'),
  facade('#8f9aa6', '#2b4a64', { lit: .2 }), facade('#e2c389', '#4a6f8c', { balcony: 1 }), facade('#a7a29a', '#355a78')
];
function boxUV(geo, sx, sy, sz) {
  const uv = geo.attributes.uv; const faces = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * faces[f][0] / FAC_W, uv.getY(i) * faces[f][1] / FAC_H); }
  uv.needsUpdate = true;
}

// ---------- world layout ----------
const GRID = 7, BLOCK = 76, ROAD = 18, PITCH = BLOCK + ROAD;
const HALF = GRID * PITCH / 2;       // city half extent
const colliders = [];                // {x0,x1,z0,z1} AABBs
const circles = [];                  // {x,z,r}
const world = new THREE.Group(); scene.add(world);

// terrain: flat inside city, hills beyond
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z) { let s = 0, a = .5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, z * f); a *= .5; f *= 2; } return s; }
function terrainH(x, z) {
  const d = Math.max(Math.abs(x), Math.abs(z)) - (HALF + 60);
  if (d <= 0) return 0;
  const k = Math.min(1, d / 220); const s = k * k * (3 - 2 * k);
  return s * (fbm(x * .004 + 7, z * .004 + 3) * 95 - 8) + Math.max(0, d - 600) * 0.02;
}
{
  const SIZE = 3200, SEG = LOW ? 160 : 240;
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const h = terrainH(x, z); p.setY(i, h - 0.05);
    const t = THREE.MathUtils.clamp(h / 70, 0, 1); const n = fbm(x * .02, z * .02);
    const c = new THREE.Color().setHSL(.25 - t * .06, .38 - t * .15, .34 + n * .1 + t * .18);
    if (h > 62) c.lerp(new THREE.Color(0xcfd2d4), Math.min(1, (h - 62) / 25));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * SIZE / 14, uv.getY(i) * SIZE / 14);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: texGrass, vertexColors: true, roughness: 1 }));
  m.receiveShadow = true; world.add(m);
}

// roads
const roadMat = new THREE.MeshStandardMaterial({ map: texAsphalt, color: 0xd0d0d0, roughness: .92 });
const lineMat = new THREE.MeshStandardMaterial({ map: texRoadLines, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function roadStrip(cx, cz, len, alongX) {
  const w = ROAD, geo = new THREE.PlaneGeometry(alongX ? len : w, alongX ? w : len); geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  const a = geo.clone(), b = geo.clone();
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); a.attributes.uv.setXY(i, u * (alongX ? len : w) / 12, v * (alongX ? w : len) / 12); b.attributes.uv.setXY(i, alongX ? v : u, alongX ? u * len / 32 : v * len / 32); }
  const m1 = new THREE.Mesh(a, roadMat); m1.position.set(cx, 0.02, cz); m1.receiveShadow = true;
  const m2 = new THREE.Mesh(b, lineMat); m2.position.set(cx, 0.04, cz); m2.receiveShadow = true;
  if (alongX) { m2.geometry.rotateY(Math.PI / 2); m2.geometry.attributes.uv.needsUpdate = true; }
  world.add(m1, m2);
}
const ringExtra = 40;
for (let i = 0; i <= GRID; i++) {
  const p = -HALF + i * PITCH;
  roadStrip(p, 0, GRID * PITCH + ringExtra * 2, false);
  roadStrip(0, p, GRID * PITCH + ringExtra * 2, true);
}
// highway out to the east (long straight)
roadStrip(HALF + 400 + 20, -HALF, 800, true);
// sidewalks + blocks
const swMat = new THREE.MeshStandardMaterial({ map: texConcrete, roughness: .95 });
texConcrete.repeat.set(1, 1);
const buildingKinds = [];
const treeSpots = [], lampSpots = [];
const block = (bi, bj) => ({ cx: -HALF + ROAD / 2 + (bi + .5) * PITCH - ROAD / 2 + ROAD / 2 - ROAD / 2 + ROAD / 2, cz: 0 });
const blockCenter = (i) => -HALF + ROAD / 2 + BLOCK / 2 + i * PITCH + (PITCH - BLOCK - ROAD) / 2 + (ROAD / 2 - ROAD / 2);
function cityBlock(i, j) {
  const cx = -HALF + PITCH / 2 + i * PITCH, cz = -HALF + PITCH / 2 + j * PITCH;
  const inner = BLOCK;
  // sidewalk slab
  const sg = new THREE.BoxGeometry(inner, 0.35, inner);
  const uv = sg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * inner / 6, uv.getY(k) * inner / 6);
  const sw = new THREE.Mesh(sg, swMat); sw.position.set(cx, 0.17, cz); sw.receiveShadow = true; sw.castShadow = false; world.add(sw);
  const center = (i === 3 && j === 3);
  const park = !center && ((i * 7 + j * 3) % 9 === 4 || (i + j) % 8 === 5);
  const half = inner / 2 - 5;
  // lamps along the block edge
  for (let k = -2; k <= 2; k++) { lampSpots.push([cx + k * 14, cz + half + 3.2, Math.PI]); lampSpots.push([cx + k * 14, cz - half - 3.2, 0]); lampSpots.push([cx + half + 3.2, cz + k * 14, -Math.PI / 2]); lampSpots.push([cx - half - 3.2, cz + k * 14, Math.PI / 2]); }
  if (park) {
    const pg = new THREE.PlaneGeometry(inner - 10, inner - 10); pg.rotateX(-Math.PI / 2);
    for (let k = 0; k < pg.attributes.uv.count; k++) pg.attributes.uv.setXY(k, pg.attributes.uv.getX(k) * 8, pg.attributes.uv.getY(k) * 8);
    const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: texGrass, roughness: 1 })); pm.position.set(cx, 0.37, cz); pm.receiveShadow = true; world.add(pm);
    // path cross
    const path = new THREE.Mesh(new THREE.PlaneGeometry(4, inner - 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texDirt, roughness: 1 }));
    path.position.set(cx, 0.4, cz); world.add(path);
    const path2 = path.clone(); path2.rotation.y = Math.PI / 2; world.add(path2);
    for (let k = 0; k < 16; k++) { const tx = cx + rr(-half + 3, half - 3), tz = cz + rr(-half + 3, half - 3); if (Math.abs(tx - cx) < 4 || Math.abs(tz - cz) < 4) continue; treeSpots.push([tx, tz, rr(.9, 1.5)]); }
    // fountain / pond centre
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.4, .5, 28), new THREE.MeshStandardMaterial({ color: 0x9a9a96, roughness: .9 })); pond.position.set(cx, .5, cz); pond.castShadow = pond.receiveShadow = true; world.add(pond);
    const water = new THREE.Mesh(new THREE.CircleGeometry(6.4, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f7fa8, roughness: .08, metalness: .6 })); water.position.set(cx, .78, cz); world.add(water);
    circles.push({ x: cx, z: cz, r: 7.4 });
    return;
  }
  if (center) { // plaza with tall landmark tower
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(inner - 6, inner - 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texConcrete, roughness: .8 })); pm.position.set(cx, .37, cz); pm.receiveShadow = true; world.add(pm);
    addBuilding(cx, cz, 18, 18, 120, 3, true);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; treeSpots.push([cx + Math.cos(a) * 26, cz + Math.sin(a) * 26, 1.1]); }
    return;
  }
  // subdivide block into 2x2 or 2x1 lots
  const gap = 4, lot = (inner - 10 - gap) / 2;
  const style = (i * 5 + j * 11) % 4; // downtown tall vs low
  const dist = Math.hypot(i - 3, j - 3);
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
    if (R() < .08) continue;
    const lx = cx - (inner - 10) / 2 + lot / 2 + a * (lot + gap), lz = cz - (inner - 10) / 2 + lot / 2 + b * (lot + gap);
    const w = rr(lot * .72, lot * .96), d = rr(lot * .72, lot * .96);
    const floors = Math.round(dist < 2.5 ? rr(5, 13) : dist < 4 ? rr(3, 7) : rr(2, 4));
    addBuilding(lx, lz, w, d, floors * 3.5, Math.floor(R() * FACADES.length), false);
  }
}
const bMats = FACADES.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: .8, metalness: .02 }));
const roofMat = new THREE.MeshStandardMaterial({ map: texRoof, roughness: .9 });
const glassTower = new THREE.MeshStandardMaterial({ color: 0x8fb4d4, roughness: .05, metalness: .9 });
function addBuilding(x, z, w, d, h, style, tower) {
  const geo = new THREE.BoxGeometry(w, h, d); boxUV(geo, w, h, d);
  const mats = tower ? glassTower : bMats[style];
  const mesh = new THREE.Mesh(geo, mats === glassTower ? glassTower : [mats, mats, roofMat, roofMat, mats, mats]);
  mesh.position.set(x, 0.35 + h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; world.add(mesh);
  // roof parapet + AC box
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .6, d + .4), new THREE.MeshStandardMaterial({ color: 0x77767a, roughness: .9 }));
  par.position.set(x, 0.35 + h + .1, z); par.castShadow = true; world.add(par);
  if (!tower) { const ac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2), new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: .6, metalness: .4 })); ac.position.set(x + rr(-w / 4, w / 4), 0.35 + h + 1.0, z + rr(-d / 4, d / 4)); ac.castShadow = true; world.add(ac);
    // shop awning + door at ground floor on random face
    const awn = new THREE.Mesh(new THREE.BoxGeometry(w * .6, .25, 2.2), new THREE.MeshStandardMaterial({ color: pick([0xc0392b, 0x1e6f8c, 0x2d7d46, 0xd9902f]), roughness: .8 }));
    awn.position.set(x, 0.35 + 3.6, z + d / 2 + 1.1); awn.castShadow = true; world.add(awn);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3, .2), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: .6 }));
    door.position.set(x, 0.35 + 1.5, z + d / 2 + .02); world.add(door);
  } else {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(.15, .6, 26, 8), new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: .8, roughness: .3 })); spire.position.set(x, 0.35 + h + 13, z); spire.castShadow = true; world.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.8, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff2222 })); beacon.position.set(x, 0.35 + h + 26, z); world.add(beacon);
  }
  colliders.push({ x0: x - w / 2 - .3, x1: x + w / 2 + .3, z0: z - d / 2 - .3, z1: z + d / 2 + .3 });
}
for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) cityBlock(i, j);

// instanced trees
function buildTrees() {
  // outskirts trees on hills + city spots
  const spots = treeSpots.slice();
  for (let k = 0; k < (LOW ? 500 : 1100); k++) {
    const a = R() * Math.PI * 2, r = HALF + 70 + R() * 700; const x = Math.cos(a) * r * (R() < .5 ? 1 : 1), z = Math.sin(a) * r;
    const h = terrainH(x, z); if (h > 52) continue; if (Math.abs(z + HALF) < 18 && x > HALF) continue; spots.push([x, z, rr(.9, 2.2)]);
  }
  const trunkG = new THREE.CylinderGeometry(.22, .38, 4, 6); trunkG.translate(0, 2, 0);
  const leafG = new THREE.IcosahedronGeometry(2.4, 1); leafG.translate(0, 5.6, 0);
  const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x5a3f2a, roughness: 1 }), spots.length);
  const leaf = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, flatShading: true }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  spots.forEach(([x, z, sc], i) => {
    const inCity = Math.abs(x) < HALF && Math.abs(z) < HALF; const y = inCity ? .35 : terrainH(x, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28); s.set(sc, sc * rr(.9, 1.2), sc); p.set(x, y, z);
    m.compose(p, q, s); trunk.setMatrixAt(i, m); leaf.setMatrixAt(i, m);
    c.setHSL(rr(.22, .32), rr(.4, .6), rr(.22, .34)); leaf.setColorAt(i, c);
    if (inCity) circles.push({ x, z, r: .5 * sc });
  });
  trunk.castShadow = leaf.castShadow = true; world.add(trunk, leaf);
}
buildTrees();

// instanced street lamps
{
  const poleG = new THREE.CylinderGeometry(.08, .12, 6.4, 6); poleG.translate(0, 3.2, 0);
  const armG = new THREE.BoxGeometry(.12, .12, 1.6); armG.translate(0, 6.4, .7);
  const lampG = new THREE.BoxGeometry(.5, .14, .9); lampG.translate(0, 6.3, 1.35);
  const pole = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x33373d, metalness: .6, roughness: .5 }), lampSpots.length);
  const arm = new THREE.InstancedMesh(armG, pole.material, lampSpots.length);
  const lamp = new THREE.InstancedMesh(lampG, new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffe9a0, emissiveIntensity: .25 }), lampSpots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  lampSpots.forEach(([x, z, ry], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); p.set(x, .35, z); m.compose(p, q, s); pole.setMatrixAt(i, m); arm.setMatrixAt(i, m); lamp.setMatrixAt(i, m); circles.push({ x, z, r: .25 }); });
  pole.castShadow = true; world.add(pole, arm, lamp);
}

// mountains backdrop colour variation is in terrain; add far lake
{
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(500, 380).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c6c8f, roughness: .05, metalness: .5 }));
  lake.position.set(-HALF - 520, -2.5, HALF + 380); world.add(lake);
}

// ---------- vehicles ----------
function makeCar(color, kind = 'sedan') {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: .25, metalness: .6, clearcoat: 1, clearcoatRoughness: .08 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: .05, metalness: .9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, .62, 4.3), paint); body.position.y = .72; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.84, .18, 1.2), paint); hood.position.set(0, 1.07, 1.45); hood.rotation.x = .08; g.add(hood);
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.84, .2, 1.0), paint); trunk.position.set(0, 1.05, -1.6); g.add(trunk);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, .62, 2.0), glass); cabin.position.set(0, 1.28, -.1); g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.64, .1, 1.7), paint); roof.position.set(0, 1.62, -.1); g.add(roof);
  const bump = (z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.95, .26, .22), dark); b.position.set(0, .5, z); g.add(b); }; bump(2.2); bump(-2.2);
  const hl = new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), tl = new THREE.MeshBasicMaterial({ color: 0xb01010 });
  for (const sx of [-.7, .7]) { const a = new THREE.Mesh(new THREE.BoxGeometry(.4, .16, .06), hl); a.position.set(sx, .85, 2.17); g.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .06), tl); b.position.set(sx, .87, -2.17); g.add(b); }
  const wheelG = new THREE.CylinderGeometry(.36, .36, .26, 20); wheelG.rotateZ(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(.22, .22, .28, 10); rimG.rotateZ(Math.PI / 2);
  const tire = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: .95 }), rim = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: .9, roughness: .25 });
  const wheels = [];
  for (const [sx, sz] of [[-.95, 1.4], [.95, 1.4], [-.95, -1.35], [.95, -1.35]]) {
    const pivot = new THREE.Group(); pivot.position.set(sx, .36, sz);
    const w = new THREE.Mesh(wheelG, tire), r = new THREE.Mesh(rimG, rim); w.add(r); pivot.add(w); g.add(pivot); wheels.push({ pivot, w, front: sz > 0 });
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  g.userData = { wheels, speed: 0, heading: 0, steer: 0, R: 1.15 };
  return g;
}
const cars = [];
function spawnCar(x, z, heading, color) { const c = makeCar(color); c.position.set(x, 0.35, z); c.rotation.y = heading; c.userData.heading = heading; scene.add(c); cars.push(c); return c; }
const carColors = [0xc62828, 0x1565c0, 0xf9a825, 0xeeeeee, 0x2e7d32, 0x222222, 0x6a1b9a, 0xff6f00];
const startZ = -HALF + PITCH * 3 + PITCH / 2 - 0; // road line between blocks
const roadC = (k) => -HALF + k * PITCH;     // road centre lines
// player start on the road crossing near the plaza
const START = { x: roadC(3) + 0, z: roadC(4) + 12 };
const playerCar = spawnCar(roadC(3) + 6, roadC(4) + 4, Math.PI / 2, 0xc62828);
// parked cars along roads
for (let k = 0; k < 46; k++) {
  const alongX = R() < .5, line = Math.floor(R() * (GRID + 1)), t = rr(-HALF + 20, HALF - 20), side = R() < .5 ? -1 : 1;
  const off = side * (ROAD / 2 - 2.2);
  const x = alongX ? t : roadC(line) + off, z = alongX ? roadC(line) + off : t;
  // skip intersections
  const nearX = Math.abs(((x + HALF) % PITCH + PITCH) % PITCH) < ROAD + 4 || Math.abs(((x + HALF) % PITCH) - PITCH) < ROAD + 4;
  const nearZ = Math.abs(((z + HALF) % PITCH + PITCH) % PITCH) < ROAD + 4 || Math.abs(((z + HALF) % PITCH) - PITCH) < ROAD + 4;
  if ((alongX && nearX) || (!alongX && nearZ)) continue;
  if (Math.hypot(x - playerCar.position.x, z - playerCar.position.z) < 14) continue;
  spawnCar(x, z, alongX ? (side > 0 ? 0 : Math.PI) + Math.PI / 2 * 0 + (alongX ? Math.PI / 2 : 0) : (side > 0 ? 0 : Math.PI), pick(carColors));
}
cars.forEach((c) => { if (c !== playerCar) { c.userData.heading = c.rotation.y; } });

// ---------- player character ----------
function makePlayer() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: .7 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x1f3b63, roughness: .85 });
  const jeans = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: .85 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xe9e9e9, roughness: .6 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: .9 });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const hips = new THREE.Group(); hips.position.y = .95; g.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  add(torso, new THREE.CapsuleGeometry(.2, .42, 6, 14), shirt, 0, .38, 0).scale.set(1.2, 1, .75);
  add(torso, new THREE.CylinderGeometry(.06, .07, .12, 10), skin, 0, .8, 0);
  const head = new THREE.Group(); head.position.set(0, .93, 0); torso.add(head);
  const hd = add(head, new THREE.SphereGeometry(.125, 18, 16), skin, 0, 0, 0); hd.scale.set(.92, 1.08, 1);
  add(head, new THREE.SphereGeometry(.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), hair, 0, .02, -.01).scale.set(.98, 1, 1.04);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  add(head, new THREE.SphereGeometry(.014, 6, 6), eyeM, -.045, .02, .115); add(head, new THREE.SphereGeometry(.014, 6, 6), eyeM, .045, .02, .115);
  const mkArm = (sx) => { const sh = new THREE.Group(); sh.position.set(sx * .29, .68, 0); torso.add(sh); add(sh, new THREE.CapsuleGeometry(.062, .22, 4, 10), shirt, 0, -.16, 0); const el = new THREE.Group(); el.position.y = -.32; sh.add(el); add(el, new THREE.CapsuleGeometry(.052, .2, 4, 10), skin, 0, -.14, 0); add(el, new THREE.SphereGeometry(.055, 10, 8), skin, 0, -.3, 0); return { sh, el }; };
  const mkLeg = (sx) => { const th = new THREE.Group(); th.position.set(sx * .11, 0, 0); hips.add(th); add(th, new THREE.CapsuleGeometry(.085, .3, 4, 10), jeans, 0, -.24, 0); const kn = new THREE.Group(); kn.position.y = -.48; th.add(kn); add(kn, new THREE.CapsuleGeometry(.072, .3, 4, 10), jeans, 0, -.22, 0); add(kn, new THREE.BoxGeometry(.13, .09, .27), shoe, 0, -.5, .06); return { th, kn }; };
  const aL = mkArm(-1), aR = mkArm(1), lL = mkLeg(-1), lR = mkLeg(1);
  g.userData = { hips, torso, head, aL, aR, lL, lR, phase: 0 };
  g.scale.setScalar(1.0);
  return g;
}
const player = makePlayer(); scene.add(player);
const P = { x: START.x, y: .35, z: START.z, vy: 0, yaw: 0, speed: 0, ground: true, inCar: null, r: .38, enterCool: 0 };
player.position.set(P.x, P.y, P.z);

// ---------- input ----------
const keys = {};
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'KeyE' || e.code === 'KeyF') toggleCar(); if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const joy = { x: 0, y: 0, id: -1 };
const btn = { jump: false, run: false, brake: false };
let camYaw = 0, camPitch = .28, camId = -1, camLast = null;
function setupTouch() {
  $('touch').style.display = 'block';
  const base = $('stickBase'), knob = $('stickKnob');
  addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      const el = document.elementFromPoint(t.clientX, t.clientY);
      if (el && el.closest('#stickBase')) { joy.id = t.identifier; moveJoy(t); }
      else if (el && el.closest('.btn')) { const b = el.closest('.btn'); b.classList.add('on'); b._t = t.identifier; if (b.id === 'bJump') btn.jump = true; if (b.id === 'bRun') btn.run = !btn.run, b.classList.toggle('on', btn.run); if (b.id === 'bBrake') btn.brake = true; if (b.id === 'bCar') toggleCar(); }
      else if (camId < 0) { camId = t.identifier; camLast = [t.clientX, t.clientY]; }
    }
  }, { passive: false });
  addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) moveJoy(t);
      else if (t.identifier === camId) { camYaw -= (t.clientX - camLast[0]) * .0055; camPitch = THREE.MathUtils.clamp(camPitch + (t.clientY - camLast[1]) * .004, -.1, 1.1); camLast = [t.clientX, t.clientY]; }
    }
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { joy.id = -1; joy.x = joy.y = 0; knob.style.transform = ''; }
      if (t.identifier === camId) camId = -1;
      for (const id of ['bJump', 'bBrake']) { const b = $(id); if (b._t === t.identifier) { b.classList.remove('on'); if (id === 'bJump') btn.jump = false; else btn.brake = false; } }
      const bc = $('bCar'); if (bc._t === t.identifier) bc.classList.remove('on');
    }
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  function moveJoy(t) {
    const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2;
    let dx = (t.clientX - cx) / R0, dy = (t.clientY - cy) / R0; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = dx; joy.y = dy; knob.style.transform = `translate(${dx * R0 * .7}px,${dy * R0 * .7}px)`;
  }
}
if (isTouch) setupTouch();
let dragging = false;
addEventListener('mousedown', (e) => { if (e.button === 0 || e.button === 2) dragging = true; });
addEventListener('mouseup', () => dragging = false);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (dragging || document.pointerLockElement) { camYaw -= (e.movementX || 0) * .005; camPitch = THREE.MathUtils.clamp(camPitch + (e.movementY || 0) * .004, -.1, 1.1); } });
addEventListener('wheel', (e) => { camDist = THREE.MathUtils.clamp(camDist + e.deltaY * .01, 3, 14); });
let camDist = 5.2;

function toggleCar() {
  if (P.enterCool > 0) return; P.enterCool = .5;
  if (P.inCar) { // exit to the left
    const c = P.inCar, h = c.userData.heading; const ox = Math.cos(h) * -2.1, oz = -Math.sin(h) * -2.1;
    P.x = c.position.x + ox; P.z = c.position.z + oz; P.y = .35; P.inCar = null; P.yaw = h; c.userData.speed *= .5; player.visible = true;
    camYaw = h; camDist = 5.2; $('bCar').innerHTML = 'CAR<br>ENTER'; $('speed').style.display = 'none';
  } else {
    let best = null, bd = 4.2; for (const c of cars) { const d = Math.hypot(c.position.x - P.x, c.position.z - P.z); if (d < bd) { bd = d; best = c; } }
    if (best) { P.inCar = best; player.visible = false; camYaw = best.userData.heading; camDist = 9; $('bCar').innerHTML = 'CAR<br>EXIT'; $('speed').style.display = 'block'; }
  }
}

// ---------- collision ----------
function pushOutCircle(x, z, r) {
  let ox = 0, oz = 0, hit = false;
  for (const b of colliders) {
    if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
    let dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      if (d2 < 1e-6) { const l = x - b.x0, rgt = b.x1 - x, t = z - b.z0, bt = b.z1 - z, m = Math.min(l, rgt, t, bt); if (m === l) dx = -1; else if (m === rgt) dx = 1; else if (m === t) dz = -1; else dz = 1; d2 = 1; }
      const d = Math.sqrt(d2), push = r - d; ox += dx / d * push; oz += dz / d * push; hit = true; x += dx / d * push; z += dz / d * push;
    }
  }
  for (const c of circles) {
    const dx = x - c.x, dz = z - c.z, rs = r + c.r; if (Math.abs(dx) > rs || Math.abs(dz) > rs) continue; const d2 = dx * dx + dz * dz;
    if (d2 < rs * rs && d2 > 1e-8) { const d = Math.sqrt(d2), push = rs - d; x += dx / d * push; z += dz / d * push; ox += dx / d * push; oz += dz / d * push; hit = true; }
  }
  return { x, z, hit, ox, oz };
}
function groundAt(x, z) { return (Math.abs(x) < HALF + 30 && Math.abs(z) < HALF + 30) ? .35 : (Math.abs(z + HALF) < 12 && x > HALF && x < HALF + 820 ? 0.02 : terrainH(x, z)); }

// ---------- update ----------
const _v = new THREE.Vector3();
let walkBlend = 0, runBlend = 0;
function updatePlayer(dt) {
  P.enterCool = Math.max(0, P.enterCool - dt);
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  ix += joy.x; iz += joy.y;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const run = keys.ShiftLeft || keys.ShiftRight || btn.run || il > .92 && isTouch && joy.id >= 0 && false;
  const jump = keys.Space || btn.jump;
  if (P.inCar) { $('hint').style.display = 'none'; driveCar(dt, P.inCar, ix, iz, jump || keys.ShiftLeft || btn.brake); P.x = P.inCar.position.x; P.z = P.inCar.position.z; return; }
  // movement relative to camera
  const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
  const wx = -iz * sy - ix * cy, wz = -iz * cy + ix * sy;
  const target = il > .08 ? (run ? 6.2 : 1.8 + 1.9 * Math.min(1, il)) : 0;
  P.speed += (target - P.speed) * Math.min(1, dt * 9);
  if (il > .08) { const ty = Math.atan2(wx, wz); let d = ty - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 12); }
  const mvx = Math.sin(P.yaw) * P.speed * dt, mvz = Math.cos(P.yaw) * P.speed * dt;
  let nx = P.x + mvx, nz = P.z + mvz;
  const res = pushOutCircle(nx, nz, P.r); nx = res.x; nz = res.z;
  P.x = nx; P.z = nz;
  const gy = groundAt(P.x, P.z);
  if (P.ground && jump) { P.vy = 5.2; P.ground = false; }
  P.vy -= 15 * dt; P.y += P.vy * dt; if (P.y <= gy) { P.y = gy; P.vy = 0; P.ground = true; } else if (P.y > gy + .02) P.ground = false;
  // hint for car
  let near = false; for (const c of cars) if (Math.hypot(c.position.x - P.x, c.position.z - P.z) < 4.2) near = true;
  const hint = $('hint'); hint.style.display = near ? 'block' : 'none'; hint.textContent = isTouch ? 'Tap CAR to enter' : 'Press E to enter the car';
  // animate
  const u = player.userData; const spd = P.speed;
  player.position.set(P.x, P.y, P.z); player.rotation.y = P.yaw;
  u.phase += dt * (spd * 1.55 + 0.01);
  const amp = Math.min(1, spd / 6.2); const ph = u.phase * 1.0;
  const swing = Math.sin(ph) * (.25 + .55 * amp) * Math.min(1, spd / 1.4);
  const lean = amp * .22;
  u.lL.th.rotation.x = swing; u.lR.th.rotation.x = -swing;
  u.lL.kn.rotation.x = Math.max(0, -Math.sin(ph + .6)) * (.4 + 1.0 * amp) * Math.min(1, spd / 1.4);
  u.lR.kn.rotation.x = Math.max(0, Math.sin(ph + .6)) * (.4 + 1.0 * amp) * Math.min(1, spd / 1.4);
  u.aL.sh.rotation.x = -swing * .9; u.aR.sh.rotation.x = swing * .9;
  u.aL.el.rotation.x = -(.15 + .9 * amp); u.aR.el.rotation.x = -(.15 + .9 * amp);
  u.torso.rotation.x = lean; u.torso.rotation.y = Math.sin(ph) * .1 * amp;
  u.hips.position.y = .95 - .02 + Math.abs(Math.cos(ph)) * (.03 + .05 * amp) * Math.min(1, spd / 1.4);
  if (!P.ground) { u.lL.th.rotation.x = -.6; u.lR.th.rotation.x = .3; u.lL.kn.rotation.x = 1.0; u.lR.kn.rotation.x = .5; u.aL.sh.rotation.x = -1.6; u.aR.sh.rotation.x = -1.6; }
}

function driveCar(dt, c, ix, iz, brake) {
  const u = c.userData; const throttle = -iz; // up = forward
  const maxF = 30, maxR = 8;
  if (throttle > .05) u.speed += (u.speed < -.5 ? 24 : 12 * throttle * (1 - Math.max(0, u.speed) / (maxF * 1.05))) * dt;
  else if (throttle < -.05) u.speed -= (u.speed > .5 ? 22 : 7 * (-throttle) * (1 - Math.max(0, -u.speed) / maxR)) * dt;
  else u.speed -= Math.sign(u.speed) * Math.min(Math.abs(u.speed), 3.2 * dt);
  if (brake) u.speed -= Math.sign(u.speed) * Math.min(Math.abs(u.speed), 26 * dt);
  u.speed -= u.speed * Math.abs(u.speed) * .0016 * dt * 60 * .1;
  const maxSteer = .62 / (1 + Math.abs(u.speed) * .055);
  u.steer += (ix * maxSteer - u.steer) * Math.min(1, dt * 7);
  const L = 2.75;
  u.heading -= u.speed / L * Math.tan(u.steer) * dt * (brake && Math.abs(u.speed) > 8 ? 1.5 : 1);
  let nx = c.position.x + Math.sin(u.heading) * u.speed * dt, nz = c.position.z + Math.cos(u.heading) * u.speed * dt;
  // two-circle collision
  let hit = false;
  for (const off of [1.4, -1.4]) {
    const fx = nx + Math.sin(u.heading) * off, fz = nz + Math.cos(u.heading) * off; const res = pushOutCircle(fx, fz, 1.05);
    if (res.hit) { nx += res.x - fx; nz += res.z - fz; hit = true; }
  }
  // other cars
  for (const o of cars) { if (o === c) continue; const dx = nx - o.position.x, dz = nz - o.position.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const d = Math.hypot(dx, dz); if (d < 3.4 && d > .01) { const pu = (3.4 - d); nx += dx / d * pu; nz += dz / d * pu; hit = true; o.userData.speed += c.userData.speed * .05; } }
  if (hit) u.speed *= (1 - Math.min(1, 3 * dt));
  c.position.x = nx; c.position.z = nz; c.rotation.y = u.heading;
  const gy = groundAt(nx, nz); c.position.y += (gy - c.position.y) * Math.min(1, dt * 10);
  // body roll / pitch
  c.rotation.z = THREE.MathUtils.lerp(c.rotation.z, -u.steer * u.speed * .008, dt * 6);
  c.rotation.x = THREE.MathUtils.lerp(c.rotation.x, -(throttle * .015) + (brake ? .02 : 0), dt * 5);
  for (const w of u.wheels) { w.w.rotation.x += u.speed * dt / .36; if (w.front) w.pivot.rotation.y = -u.steer * 1.0; }
  $('speed').firstChild.nodeValue = Math.round(Math.abs(u.speed) * 3.6) + ' ';
}
function idleCars(dt) { for (const c of cars) { if (c === P.inCar) continue; const u = c.userData; if (Math.abs(u.speed) > .05) { u.speed *= (1 - Math.min(1, 2 * dt)); c.position.x += Math.sin(u.heading) * u.speed * dt; c.position.z += Math.cos(u.heading) * u.speed * dt; for (const w of u.wheels) w.w.rotation.x += u.speed * dt / .36; } } }

// ---------- camera ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function updateCamera(dt, snap) {
  const tx = P.inCar ? P.inCar.position.x : P.x, tz = P.inCar ? P.inCar.position.z : P.z, ty = (P.inCar ? P.inCar.position.y + 1.2 : P.y + 1.55);
  if (P.inCar && !(dragging || camId >= 0)) { // chase camera drifts behind car
    const h = P.inCar.userData.heading; let d = h - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(P.inCar.userData.speed) > 2) camYaw += d * Math.min(1, dt * 2.2);
  }
  if (!P.inCar && !(dragging || camId >= 0) && P.speed > 2 && false) { }
  const dist = camDist;
  const ox = Math.sin(camYaw) * Math.cos(camPitch) * -dist, oz = Math.cos(camYaw) * Math.cos(camPitch) * -dist, oy = Math.sin(camPitch) * dist + (P.inCar ? 1.6 : .3);
  _v.set(tx + ox + (P.inCar ? 0 : 0), ty + oy, tz + oz);
  const gh = groundAt(_v.x, _v.z) + .6; if (_v.y < gh) _v.y = gh;
  // don't clip into buildings: pull the camera in if inside a collider
  for (let k = 0; k < 4; k++) { let inside = false; for (const b of colliders) { if (_v.x > b.x0 && _v.x < b.x1 && _v.z > b.z0 && _v.z < b.z1 && _v.y < 200) { inside = true; break; } } if (!inside) break; _v.x = THREE.MathUtils.lerp(_v.x, tx, .35); _v.z = THREE.MathUtils.lerp(_v.z, tz, .35); }
  if (snap) camPos.copy(_v); else camPos.lerp(_v, Math.min(1, dt * 10));
  camera.position.copy(camPos);
  camLook.set(tx, ty, tz); camera.lookAt(camLook);
  dir.target.position.set(tx, 0, tz); dir.position.set(tx + sun.x * 120, sun.y * 120, tz + sun.z * 120); dir.target.updateMatrixWorld();
}

// ---------- loop ----------
let last = performance.now(), frames = 0, fpsT = 0, fps = 0, started = false;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (started) { updatePlayer(dt); idleCars(dt); }
  updateCamera(dt, !started);
  renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT > .5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; $('info').textContent = `Street Empire · Phase 1 preview · ${fps} FPS · ${Math.round(P.x)}, ${Math.round(P.z)}`; }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); checkOrient(); });
function checkOrient() { $('rot').style.display = (isTouch && innerHeight > innerWidth) ? 'flex' : 'none'; }
checkOrient();

// helpers for QA
window.ZC = {
  P, cars, camera, get started() { return started; },
  tp(x, z, yaw = 0, pitch = .28, dist = 5.2) { P.x = x; P.z = z; P.y = groundAt(x, z); P.yaw = yaw; camYaw = yaw; camPitch = pitch; camDist = dist; },
  enterNearest() { P.enterCool = 0; toggleCar(); },
  setKeys(o) { Object.assign(keys, o); },
  info() { return { P: { x: P.x, z: P.z, y: P.y, speed: P.speed, inCar: !!P.inCar }, car: playerCar.userData.speed, colliders: colliders.length }; }
};
$('bar').firstElementChild.style.width = '100%'; $('lt').textContent = 'Ready';
const sb = $('start'); sb.style.display = 'inline-block';
function go() {
  started = true; const l = $('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 700);
  try { if (!isTouch && Q.has('fs') === false) { /* no forced fullscreen */ } else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); } catch (e) { }
  try { if (isTouch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); } catch (e) { }
}
sb.addEventListener('click', go);
if (Q.has('auto')) go();
camYaw = 0; updateCamera(0, true);
requestAnimationFrame(frame);

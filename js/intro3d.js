/* Cinématique 3D d'ouverture : une maquette de carte posée sur une table
   s'illumine (contour bleu, montagnes, routes dorées), puis une ville sort de
   terre (maisons colorées, stade, phare, faisceaux, trajets d'avion) avant le
   logo Plan Voyage. Île imaginaire, aucune donnée réelle.
   Une fois par session ; touche ou bouton « Passer » ; rien si l'utilisateur
   réduit les animations ou si WebGL manque. Three.js (MIT) est embarqué dans
   js/vendor/three-intro.min.js et chargé seulement quand l'intro se joue. */
const box = document.getElementById("intro3d");
const DURATION = 10.2;

function lang() { try { return localStorage.getItem("pv_lang") || "fr"; } catch (e) { return "fr"; } }
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}

let finished = false, stopLoop = null;
function finish(fast) {
  if (finished || !box) return; finished = true;
  document.documentElement.classList.remove("intro-on");
  box.classList.add("out");
  setTimeout(() => { if (stopLoop) stopLoop(); box.remove(); }, fast ? 350 : 800);
}

(async function start() {
  if (!box) return;
  let seen = false;
  try { seen = sessionStorage.getItem("pv_intro") === "1"; sessionStorage.setItem("pv_intro", "1"); } catch (e) {}
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || reduce || !hasWebGL()) { box.remove(); return; }
  document.documentElement.classList.add("intro-on");

  const skip = box.querySelector(".i3-skip");
  const dict = (window.I18N && (I18N[lang()] || I18N.fr)) || {};
  skip.textContent = dict.skip || "Passer";
  box.addEventListener("pointerdown", () => finish(true));
  addEventListener("keydown", e => { if (["Escape", "Enter", " "].includes(e.key)) finish(true); });

  // Chargement de la bibliothèque : si c'est trop lent, on ouvre l'app directement.
  let T;
  try {
    T = await Promise.race([import("./vendor/three-intro.min.js"), new Promise((_, no) => setTimeout(() => no(new Error("lent")), 6000))]);
  } catch (e) { finish(true); return; }
  if (finished) return;
  try { run(T); } catch (e) { finish(true); }
})();

function run(T) {
  const W = () => innerWidth, H = () => innerHeight;
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  box.querySelector(".i3-stage").appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color(0x0a1118);
  scene.fog = new T.Fog(0x0a1118, 18, 34);
  const camera = new T.PerspectiveCamera(45, W() / H(), 0.1, 80);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => x * x * (3 - 2 * x);
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glow = (hex, k = 2.2) => new T.Color(hex).multiplyScalar(k);

  /* ---------- Pièce : sol, mur à lames, bandes lumineuses, lampe ---------- */
  scene.add(new T.AmbientLight(0x8fa6c0, 0.35));
  const key = new T.DirectionalLight(0xffe2b8, 2.2); key.position.set(-6, 10, 6); scene.add(key);
  const rim = new T.PointLight(0xffc27a, 30, 20, 2); rim.position.set(-6, 4, -6); scene.add(rim);
  const mapLight = new T.PointLight(0x3d9bff, 0, 12, 2); mapLight.position.set(0, 2.2, 0); scene.add(mapLight);

  const floor = new T.Mesh(new T.CircleGeometry(30, 48), new T.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.4; scene.add(floor);
  const wallMat = new T.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.8 });
  const wall = new T.Group();
  for (let i = -16; i <= 16; i++) {
    const s = new T.Mesh(new T.BoxGeometry(0.42, 14, 0.25), wallMat);
    s.position.set(i * 0.5, 4, -10 - (i % 2) * 0.08); wall.add(s);
  }
  for (const x of [-5.2, 4.6]) {
    const strip = new T.Mesh(new T.BoxGeometry(0.12, 14, 0.1), new T.MeshBasicMaterial({ color: glow(0xffe0b0, 1.25), toneMapped: false }));
    strip.position.set(x, 4, -9.7); wall.add(strip);
  }
  scene.add(wall);

  /* ---------- Table ronde ---------- */
  const table = new T.Mesh(new T.CylinderGeometry(7.2, 7.2, 0.3, 96), new T.MeshStandardMaterial({ color: 0x14181d, roughness: 0.25, metalness: 0.6 }));
  table.position.y = -0.15; scene.add(table);
  const foot = new T.Mesh(new T.CylinderGeometry(1.2, 1.8, 2.2, 40), new T.MeshStandardMaterial({ color: 0x101316, roughness: 0.5 }));
  foot.position.y = -1.4; scene.add(foot);

  /* ---------- Île : plaque découpée, bord lumineux ---------- */
  const R = a => 4.7 * (1 + 0.07 * Math.sin(3 * a + 0.6) + 0.05 * Math.sin(7 * a + 1.3) + 0.03 * Math.sin(13 * a));
  const inside = (x, z, m = 0) => Math.hypot(x, z) < R(Math.atan2(z, x)) - m;
  const N = 220, shape = new T.Shape(), coast = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, r = R(a), x = r * Math.cos(a), z = r * Math.sin(a);
    i ? shape.lineTo(x, -z) : shape.moveTo(x, -z);
    coast.push(new T.Vector3(x, 0.17, z));
  }
  const plateGeo = new T.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false, curveSegments: 1 });
  plateGeo.rotateX(-Math.PI / 2);
  const edgeMat = new T.MeshBasicMaterial({ color: glow(0x3da2ff, 1.3), toneMapped: false, transparent: true, opacity: 0 });
  const plate = new T.Mesh(plateGeo, [new T.MeshStandardMaterial({ color: 0x14365a, roughness: 0.35, metalness: 0.2, emissive: 0x0b2440, emissiveIntensity: 0 }), edgeMat]);
  scene.add(plate);
  const coastLine = new T.Line(new T.BufferGeometry().setFromPoints(coast), new T.LineBasicMaterial({ color: glow(0x8fd0ff, 1.8), toneMapped: false }));
  coastLine.geometry.setDrawRange(0, 0); scene.add(coastLine);

  // Îlots au large, cerclés de bleu
  const islets = [];
  for (const [cx, cz, s] of [[-3.6, 4.3, 0.7], [-1.7, 5.4, 0.5], [5.2, 3.1, 0.45]]) {
    const pts = [], sh = new T.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2, r = s * (1 + 0.18 * Math.sin(3 * a + cx) + 0.1 * Math.sin(5 * a));
      const x = cx + r * Math.cos(a) * 1.5, z = cz + r * Math.sin(a) * 0.8;
      i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); pts.push(new T.Vector3(x, 0.03, z));
    }
    const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x0f2236, roughness: 0.6, transparent: true, opacity: 0 }));
    m.position.y = 0.02;
    const ring = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: glow(0x5ab8ff, 1.6), toneMapped: false, transparent: true, opacity: 0 }));
    scene.add(m, ring); islets.push([m, ring]);
  }

  /* ---------- Montagnes : plateau tabulaire + pic ---------- */
  const rockMat = new T.MeshStandardMaterial({ color: 0x4a515b, roughness: 0.95, flatShading: true });
  const wireMat = new T.MeshBasicMaterial({ color: glow(0x5fb8ff, 1.2), wireframe: true, transparent: true, opacity: 0, toneMapped: false });
  function mountain(top, bottom, h, x, z, k) {
    const g = new T.CylinderGeometry(top, bottom, h, 72, 8, false);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), a = Math.atan2(vz, vx);
      const rr = Math.hypot(vx, vz); if (rr < 1e-3) continue;
      const ridge = 1 + k * (0.18 * Math.sin(a * 9) + 0.12 * Math.sin(a * 23 + vy * 3) + 0.08 * Math.sin(a * 41));
      const f = ridge * (1 + 0.1 * Math.sin(a * 2.0));
      p.setXYZ(i, vx * f, vy + (vy > h / 2 - 0.01 ? 0.04 * Math.sin(a * 7) : 0), vz * f * 0.82);
    }
    g.computeVertexNormals(); g.translate(0, h / 2, 0);
    const grp = new T.Group(); grp.position.set(x, 0.15, z);
    grp.add(new T.Mesh(g, rockMat), new T.Mesh(g, wireMat));
    grp.scale.y = 0.001; scene.add(grp); return grp;
  }
  const mesa = mountain(1.45, 2.3, 1.35, -1.2, -1.7, 1);
  const peak = mountain(0.08, 1.05, 1.5, 1.25, -1.5, 0.8);
  const footprint = [[-1.2, -1.7, 2.5], [1.25, -1.5, 1.2]];

  /* ---------- Routes dorées (qui se propagent depuis le port) ---------- */
  const city = { x: 2.3, z: 1.2, r: 1.45 }, stadiumPos = [0.2, 0.35];
  const free = (x, z, m = 0.2) => inside(x, z, m) && footprint.every(([fx, fz, fr]) => Math.hypot(x - fx, z - fz) > fr * 0.85);
  const segs = [];
  for (let s = 0; s < 70; s++) {
    let x = (rnd() * 2 - 1) * 4.2, z = (rnd() * 2 - 1) * 4.2;
    if (!free(x, z)) continue;
    let dir = Math.floor(rnd() * 6) * (Math.PI / 3) + (rnd() - 0.5) * 0.3;
    for (let k = 0; k < 9; k++) {
      if (rnd() < 0.35) dir += (rnd() < 0.5 ? 1 : -1) * Math.PI / 2;
      const L = 0.25 + rnd() * 0.35, nx = x + Math.cos(dir) * L, nz = z + Math.sin(dir) * L;
      if (!free(nx, nz)) break;
      segs.push([x, z, nx, nz]); x = nx; z = nz;
    }
  }
  const origin = [-0.6, 2.4];
  segs.sort((a, b) => Math.hypot(a[0] - origin[0], a[1] - origin[1]) - Math.hypot(b[0] - origin[0], b[1] - origin[1]));
  const rp = new Float32Array(segs.length * 6);
  segs.forEach((s, i) => rp.set([s[0], 0.165, s[1], s[2], 0.165, s[3]], i * 6));
  const roadGeo = new T.BufferGeometry(); roadGeo.setAttribute("position", new T.BufferAttribute(rp, 3)); roadGeo.setDrawRange(0, 0);
  scene.add(new T.LineSegments(roadGeo, new T.LineBasicMaterial({ color: glow(0xf0b550, 1.5), toneMapped: false })));

  /* ---------- Poussière lumineuse bleue ---------- */
  const PN = 1400, pPos = new Float32Array(PN * 3), pFrom = new Float32Array(PN * 3), pTo = new Float32Array(PN * 3);
  for (let i = 0; i < PN; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 4.6;
    pTo.set([r * Math.cos(a), 0.18, r * Math.sin(a)], i * 3);
    pFrom.set([r * Math.cos(a + 1.2) * 1.3, 0.4 + rnd() * 2.6, r * Math.sin(a + 1.2) * 1.3], i * 3);
  }
  const dustGeo = new T.BufferGeometry(); dustGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
  const dustMat = new T.PointsMaterial({ color: glow(0x8fd4ff, 1.4), size: 0.035, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
  scene.add(new T.Points(dustGeo, dustMat));

  /* ---------- Ville : colline de maisons colorées, arbres, port ---------- */
  const hill = (x, z) => { const d = Math.hypot(x - city.x, z - city.z) / city.r; return d < 1 ? 0.55 * Math.pow(1 - d, 1.4) : 0; };
  const houses = [], lights = [], trees = [];
  const pastel = [0xf4a6b8, 0x9fd8c4, 0xf7d58b, 0xb9a7f0, 0x9cc8f2, 0xf6b48a, 0xc8e69a, 0xeeeeea];
  const neon = [0xff5fa2, 0x3cf08a, 0xb36bff, 0xffb347, 0x4fd2ff, 0xffe066, 0xff6b6b];
  for (let i = 0; i < 900 && houses.length < 300; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * city.r, x = city.x + d * Math.cos(a), z = city.z + d * Math.sin(a) * 0.9;
    if (!inside(x, z, 0.15) || houses.some(h => Math.hypot(h.x - x, h.z - z) < 0.13)) continue;
    const w = 0.09 + rnd() * 0.06, hh = 0.08 + rnd() * 0.12, y = 0.15 + hill(x, z);
    houses.push({ x, z, y, w, d: w * (0.8 + rnd() * 0.5), h: hh, rot: rnd() * Math.PI, c: pastel[Math.floor(rnd() * pastel.length)], delay: d / city.r });
    if (rnd() < 0.75) lights.push({ x, z, y: y + hh * 0.35, s: w * 0.55, h: hh * 0.3, rot: houses[houses.length - 1].rot, c: neon[Math.floor(rnd() * neon.length)], delay: d / city.r });
    if (rnd() < 0.45) trees.push({ x: x + (rnd() - 0.5) * 0.12, z: z + (rnd() - 0.5) * 0.12, y, s: 0.04 + rnd() * 0.04, delay: d / city.r });
  }
  // Port : bâtiments blancs le long de la côte, fenêtres chaudes
  for (let i = 0; i < 16; i++) {
    const x = -2.1 + i * 0.2 + rnd() * 0.05, z = 2.6 + rnd() * 0.35;
    if (!inside(x, z, 0.12)) continue;
    const h = 0.12 + rnd() * 0.2;
    houses.push({ x, z, y: 0.15, w: 0.16, d: 0.22, h, rot: 0, c: 0xf2f0ea, delay: 0.2 + i * 0.03 });
    lights.push({ x, z, y: 0.15 + h * 0.45, s: 0.07, h: h * 0.14, rot: 0, c: 0xffd08a, delay: 0.25 + i * 0.03 });
  }
  const unit = new T.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
  const houseMesh = new T.InstancedMesh(unit, new T.MeshStandardMaterial({ roughness: 0.7 }), houses.length);
  const lightMesh = new T.InstancedMesh(unit, new T.MeshBasicMaterial({ toneMapped: false }), lights.length);
  const cone = new T.ConeGeometry(1, 2.2, 6); cone.translate(0, 1.1, 0);
  const treeMesh = new T.InstancedMesh(cone, new T.MeshStandardMaterial({ color: 0x2f6b3d, roughness: 0.9 }), trees.length);
  houses.forEach((h, i) => houseMesh.setColorAt(i, new T.Color(h.c)));
  lights.forEach((l, i) => lightMesh.setColorAt(i, glow(l.c, 1.7)));
  scene.add(houseMesh, lightMesh, treeMesh);
  const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function placeAll(t) {
    const grow = (d, base) => easeOut(prog(t, base + d * 0.9, base + d * 0.9 + 0.5));
    houses.forEach((h, i) => { const g = grow(h.delay, 4.0); Q.setFromAxisAngle(UP, h.rot); const v = g > 0 ? 1 : 1e-4; S.set(h.w * v, Math.max(1e-4, h.h * g), h.d * v); P.set(h.x, h.y, h.z); houseMesh.setMatrixAt(i, M.compose(P, Q, S)); });
    lights.forEach((l, i) => { const g = grow(l.delay, 4.35); Q.setFromAxisAngle(UP, l.rot); S.set(l.s * 1.9 * g + 1e-3, Math.max(1e-3, l.h * g), l.s * 1.9 * g + 1e-3); P.set(l.x, l.y, l.z); lightMesh.setMatrixAt(i, M.compose(P, Q, S)); });
    trees.forEach((tr, i) => { const g = grow(tr.delay, 4.5); Q.identity(); S.setScalar(Math.max(1e-3, tr.s * g)); P.set(tr.x, tr.y, tr.z); treeMesh.setMatrixAt(i, M.compose(P, Q, S)); });
    houseMesh.instanceMatrix.needsUpdate = lightMesh.instanceMatrix.needsUpdate = treeMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Stade, phare ---------- */
  const stadium = new T.Group(); stadium.position.set(stadiumPos[0], 0.15, stadiumPos[1]);
  const bowl = new T.LatheGeometry([new T.Vector2(0.42, 0), new T.Vector2(0.62, 0), new T.Vector2(0.7, 0.22), new T.Vector2(0.66, 0.26), new T.Vector2(0.5, 0.06)], 64);
  stadium.add(new T.Mesh(bowl, new T.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.4, side: T.DoubleSide })));
  const pitch = new T.Mesh(new T.CircleGeometry(0.42, 48), new T.MeshStandardMaterial({ color: 0x2f8a4a, roughness: 0.8 }));
  pitch.rotation.x = -Math.PI / 2; pitch.position.y = 0.01; stadium.add(pitch);
  const crown = new T.Mesh(new T.TorusGeometry(0.68, 0.012, 8, 96), new T.MeshBasicMaterial({ color: glow(0xffffff, 1.6), toneMapped: false }));
  crown.rotation.x = Math.PI / 2; crown.position.y = 0.25; stadium.add(crown);
  stadium.scale.setScalar(0.001); scene.add(stadium);

  const light = new T.Group(); const lh = [city.x + 0.9, city.z - 0.75];
  light.position.set(lh[0], 0.15 + hill(lh[0], lh[1]), lh[1]);
  light.add(new T.Mesh(new T.CylinderGeometry(0.06, 0.09, 0.6, 16).translate(0, 0.3, 0), new T.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.5 })));
  light.add(new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.1, 16).translate(0, 0.65, 0), new T.MeshStandardMaterial({ color: 0x22262b })));
  const beacon = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshBasicMaterial({ color: glow(0xffe2a0, 4), toneMapped: false }));
  beacon.position.y = 0.65; light.add(beacon);
  light.scale.setScalar(0.001); scene.add(light);

  /* ---------- Éclat de lumière (sprite) ---------- */
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,245,220,1)"); gr.addColorStop(0.2, "rgba(255,210,140,.7)"); gr.addColorStop(1, "rgba(255,180,90,0)");
  cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  cx.fillStyle = "rgba(255,240,210,.9)"; cx.fillRect(0, 62, 128, 4); cx.fillRect(62, 0, 4, 128);
  const flareTex = new T.CanvasTexture(cv);
  const flare = new T.Sprite(new T.SpriteMaterial({ map: flareTex, color: glow(0xffffff, 2), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
  flare.position.set(1.25, 1.75, -1.5); scene.add(flare);
  const beaconFlare = flare.clone(); beaconFlare.material = flare.material.clone(); scene.add(beaconFlare);

  /* ---------- Faisceaux bleus, trajets d'avion, drones, étoiles ---------- */
  const beams = [];
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2, r = R(a) - 0.25 - rnd() * 0.8;
    const bg = new T.CylinderGeometry(0.01, 0.035, 1, 10, 4, true).translate(0, 0.5, 0);
    const ca = new Float32Array(bg.attributes.position.count * 4);
    for (let v = 0; v < bg.attributes.position.count; v++) { const y = bg.attributes.position.getY(v); ca.set([1, 1, 1, Math.pow(1 - y, 1.6)], v * 4); }
    bg.setAttribute("color", new T.BufferAttribute(ca, 4));
    const b = new T.Mesh(bg, new T.MeshBasicMaterial({ color: glow(0x7fcbff, 1.6), vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
    b.position.set(r * Math.cos(a), 0.15, r * Math.sin(a)); b.scale.y = 0.001; b.userData = { h: 0.8 + rnd() * 1.2, d: rnd() * 0.8 };
    scene.add(b); beams.push(b);
  }
  const arcs = [];
  for (const [from, to, hgt, col] of [[[-0.6, 2.4], [2.6, 1.0], 2.2, 0xb48cff], [[0.2, 0.35], [-3.4, 0.8], 2.8, 0x7fb6ff], [[2.4, 1.2], [4.6, -2.6], 2.4, 0xe8b860]]) {
    const c = new T.QuadraticBezierCurve3(new T.Vector3(from[0], 0.2, from[1]), new T.Vector3((from[0] + to[0]) / 2, hgt, (from[1] + to[1]) / 2), new T.Vector3(to[0], 0.2, to[1]));
    const g = new T.BufferGeometry().setFromPoints(c.getPoints(90)); g.setDrawRange(0, 0);
    const line = new T.Line(g, new T.LineBasicMaterial({ color: glow(col, 1.6), toneMapped: false, transparent: true }));
    const dot = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), new T.MeshBasicMaterial({ color: glow(col, 4), toneMapped: false }));
    dot.visible = false; scene.add(line, dot); arcs.push({ c, g, dot });
  }
  const drones = [];
  for (let i = 0; i < 3; i++) {
    const d = new T.Group();
    d.add(new T.Mesh(new T.BoxGeometry(0.16, 0.03, 0.16), new T.MeshStandardMaterial({ color: 0x1d2228 })));
    const led = new T.Mesh(new T.SphereGeometry(0.018, 8, 6), new T.MeshBasicMaterial({ color: glow(i % 2 ? 0xff4d4d : 0x4dd2ff, 4), toneMapped: false }));
    led.position.y = -0.02; d.add(led); d.visible = false; scene.add(d); drones.push(d);
  }
  const SN = 400, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) sp.set([(rnd() * 2 - 1) * 14, 3 + rnd() * 6, -2 - rnd() * 7], i * 3);
  const starGeo = new T.BufferGeometry(); starGeo.setAttribute("position", new T.BufferAttribute(sp, 3));
  const starMat = new T.PointsMaterial({ color: glow(0xcfe6ff, 1.2), size: 0.04, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  scene.add(new T.Points(starGeo, starMat));

  /* ---------- Caméra : plan large puis travelling autour de la ville ---------- */
  const path = new T.CatmullRomCurve3([new T.Vector3(0.5, 8.5, 15), new T.Vector3(-4.5, 6.4, 11), new T.Vector3(-3.4, 4.6, 8.6), new T.Vector3(1.2, 3.7, 7.4), new T.Vector3(5.4, 3.1, 6.2)]);
  const look0 = new T.Vector3(0, 0, 0), look1 = new T.Vector3(1.4, 0.4, 0.6), look = new T.Vector3();

  /* ---------- Rendu avec halo lumineux (bloom) ---------- */
  const rt = new T.WebGLRenderTarget(W(), H(), { type: T.HalfFloatType, samples: 4 });
  const composer = new T.EffectComposer(renderer, rt);
  composer.addPass(new T.RenderPass(scene, camera));
  const bloom = new T.UnrealBloomPass(new T.Vector2(W() / 2, H() / 2), 0.55, 0.4, 0.95);
  composer.addPass(bloom);
  composer.addPass(new T.OutputPass());
  function resize() {
    const a = W() / H();
    camera.aspect = a;
    camera.fov = clamp(2 * Math.atan(Math.tan((27 * Math.PI) / 180) / a) * 180 / Math.PI, 40, 74);
    camera.updateProjectionMatrix();
    renderer.setSize(W(), H()); composer.setSize(W(), H());
  }
  resize(); addEventListener("resize", resize);

  const endCard = box.querySelector(".i3-end");
  const t0 = performance.now();
  let raf = 0;
  function frame() {
    const t = (performance.now() - t0) / 1000;
    // Caméra
    const k = ease(prog(t, 0, DURATION - 0.6));
    path.getPointAt(k, camera.position);
    look.lerpVectors(look0, look1, ease(prog(t, 2.5, 8)));
    camera.lookAt(look);
    // Contour et plaque
    coastLine.geometry.setDrawRange(0, Math.floor(coast.length * ease(prog(t, 0.3, 2.0))));
    edgeMat.opacity = ease(prog(t, 1.4, 2.4)) * 0.8;
    plate.material[0].emissiveIntensity = ease(prog(t, 1.0, 3.0)) * 0.7;
    mapLight.intensity = ease(prog(t, 0.6, 2.4)) * 5;
    // Poussière : tourbillon qui retombe sur la carte
    const dp = ease(prog(t, 0.2, 2.6));
    for (let i = 0; i < PN * 3; i += 3) {
      const swirl = (1 - dp) * 0.6;
      const fx = pFrom[i], fz = pFrom[i + 2], c = Math.cos(swirl), s = Math.sin(swirl);
      pPos[i] = (fx * c - fz * s) * (1 - dp) + pTo[i] * dp;
      pPos[i + 1] = pFrom[i + 1] * (1 - dp) + pTo[i + 1] * dp;
      pPos[i + 2] = (fx * s + fz * c) * (1 - dp) + pTo[i + 2] * dp;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = prog(t, 0.2, 0.8) * (1 - prog(t, 3.0, 4.2) * 0.85);
    // Montagnes : fil de fer bleu puis roche
    for (const [m, a] of [[mesa, 1.0], [peak, 1.3]]) { m.scale.y = Math.max(0.001, easeOut(prog(t, a, a + 1.4))); m.visible = t > a; }
    wireMat.opacity = prog(t, 1.0, 1.6) * (1 - prog(t, 2.4, 3.4)) * 0.9;
    // Routes
    roadGeo.setDrawRange(0, Math.floor(segs.length * 2 * ease(prog(t, 1.6, 3.6)) / 2) * 2);
    // Îlots
    islets.forEach(([m, r], i) => { const o = ease(prog(t, 2.6 + i * 0.15, 3.4 + i * 0.15)); m.material.opacity = o; r.material.opacity = o; });
    // Éclat sur le pic
    const f = prog(t, 3.0, 4.2), fo = Math.sin(Math.PI * f);
    flare.material.opacity = fo * 0.85; flare.scale.setScalar(0.4 + fo * 1.6);
    // Ville, stade, phare
    placeAll(t);
    stadium.scale.setScalar(Math.max(0.001, easeOut(prog(t, 4.8, 5.8))));
    light.scale.setScalar(Math.max(0.001, easeOut(prog(t, 5.0, 5.8))));
    beacon.getWorldPosition(beaconFlare.position);
    const bo = prog(t, 5.6, 6.2) * (0.75 + 0.25 * Math.sin(t * 6));
    beaconFlare.material.opacity = bo; beaconFlare.scale.setScalar(0.15 + bo * 0.35);
    // Faisceaux
    beams.forEach(b => { b.scale.y = Math.max(0.001, b.userData.h * easeOut(prog(t, 5.6 + b.userData.d, 6.6 + b.userData.d))); });
    // Trajets d'avion
    arcs.forEach((a, i) => {
      const p = ease(prog(t, 6.0 + i * 0.35, 7.4 + i * 0.35));
      a.g.setDrawRange(0, Math.floor(91 * p));
      a.dot.visible = p > 0 && p < 1; if (a.dot.visible) a.c.getPointAt(p, a.dot.position);
    });
    // Drones
    drones.forEach((d, i) => {
      const p = prog(t, 6.2 + i * 0.4, DURATION);
      d.visible = p > 0;
      d.position.set(-4 + p * 9 + i * 0.6, 2.4 + i * 0.5 + Math.sin(t * 2 + i) * 0.05, -1.5 + i * 1.2 - p * 1.5);
    });
    starMat.opacity = ease(prog(t, 5.8, 7.5));
    // Carte de fin : logo
    if (t > 7.9 && !endCard.classList.contains("on")) endCard.classList.add("on");
    composer.render();
    if (t > DURATION) { finish(false); return; }
    raf = requestAnimationFrame(frame);
  }
  stopLoop = () => {
    cancelAnimationFrame(raf); removeEventListener("resize", resize);
    composer.dispose && composer.dispose(); rt.dispose(); renderer.dispose();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  };
  box.classList.add("ready");
  raf = requestAnimationFrame(frame);
}

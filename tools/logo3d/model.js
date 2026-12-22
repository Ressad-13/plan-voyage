// Plan Voyage — construction du logo 3D (globe, orbite dorée, avion, repère).
// Ce fichier ne sert qu'à FABRIQUER le modèle : tools/logo3d/build.html l'exporte en
// assets/logo3d/plan-voyage-logo.glb, que l'application charge ensuite (js/logo3d.js).
// Unités : rayon du globe = 1. Toutes les pièces sont nommées pour être retrouvées
// dans Blender ou par le code (Globe, Orbit, OrbitFine, FlightPivot, Airplane, Pin).
import * as THREE from "../../js/vendor/three/three.module.min.js";
import { mergeGeometries } from "../../js/vendor/three/BufferGeometryUtils.js";

/* ---------- Matériaux (PBR, exportés tels quels en glTF) ---------- */
export function makeMaterials(tex) {
  const gold = new THREE.MeshPhysicalMaterial({ name: "Or", color: 0xE6A733, metalness: 1, roughness: 0.24 });
  const goldBright = new THREE.MeshPhysicalMaterial({ name: "OrClair", color: 0xF0C46A, metalness: 1, roughness: 0.14, emissive: 0x4A2E08, emissiveIntensity: 1 });
  const hull = new THREE.MeshPhysicalMaterial({ name: "Carlingue", color: 0xF3F5F8, metalness: 0.45, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const metal = new THREE.MeshPhysicalMaterial({ name: "MetalBrosse", color: 0xC9CED6, metalness: 1, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ name: "Hublots", color: 0x0B1220, metalness: 0.6, roughness: 0.25 });
  const globe = new THREE.MeshStandardMaterial({
    name: "GlobeNuit", map: tex.color, emissiveMap: tex.lights, emissive: 0xFFFFFF, emissiveIntensity: 2.2,
    roughness: 0.9, metalness: 0.0
  });
  return { gold, goldBright, hull, metal, dark, globe };
}

/* ---------- Globe ---------- */
function makeGlobe(m) {
  const g = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), m.globe);
  g.name = "Globe";
  g.rotation.y = -1.9; // Europe et Afrique face à la caméra, comme la référence
  return g;
}

/* ---------- Orbite : ruban doré effilé (« virgule »), plus large devant ---------- */
function ribbon(R, wMin, wMax, thick, segs = 360, prof = 18, phase = 0) {
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, a = t * Math.PI * 2;
    // largeur : fine derrière, pleine devant ; épaisseur suit la largeur
    const k = Math.pow(0.5 + 0.5 * Math.cos(a - phase), 1.6);
    const w = wMin + (wMax - wMin) * k, h = thick * (0.45 + 0.55 * k);
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    for (let j = 0; j <= prof; j++) {
      const p = j / prof * Math.PI * 2;
      const r = R + Math.cos(p) * w, y = Math.sin(p) * h;
      pos.push(dir.x * r, y, dir.z * r);
      const n = new THREE.Vector3(dir.x * Math.cos(p) / w, Math.sin(p) / h, dir.z * Math.cos(p) / w).normalize();
      nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < prof; j++) {
    const a = i * (prof + 1) + j, b = a + prof + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/* ---------- Avion de ligne (nez vers +X, ailes selon Z, dessus vers +Y) ---------- */
function makeAirplane(m) {
  const plane = new THREE.Group(); plane.name = "Airplane";
  // Fuselage : profil tourné (lathe) autour de l'axe Y, puis couché selon X
  const prof = [];
  const L = 1.0, R = 0.062;
  const pts = [[0, 0.5], [0.022, 0.492], [0.04, 0.47], [0.053, 0.44], [0.06, 0.4], [R, 0.33], [R, -0.22], [0.058, -0.3], [0.046, -0.38], [0.03, -0.45], [0.012, -0.5], [0, -0.505]];
  for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y * L));
  const fus = new THREE.LatheGeometry(prof, 48);
  fus.rotateZ(-Math.PI / 2);
  const fuselage = new THREE.Mesh(fus, m.hull); fuselage.name = "Fuselage"; plane.add(fuselage);

  // Ailes : forme en flèche extrudée et biseautée
  function wing(span, root, tip, sweep, thick, side) {
    const s = new THREE.Shape();
    s.moveTo(0.06, 0); s.lineTo(0.06 - sweep, span); s.lineTo(0.06 - sweep - tip, span); s.lineTo(0.06 - root, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45, bevelSize: thick * 0.6, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, -thick / 2);
    g.rotateX(Math.PI / 2 * side); // à plat, côté gauche ou droit
    return g;
  }
  const wingGeo = mergeGeometries([wing(0.46, 0.24, 0.07, 0.24, 0.014, 1), wing(0.46, 0.24, 0.07, 0.24, 0.014, -1)].map(g => g.toNonIndexed()));
  const wings = new THREE.Mesh(wingGeo, m.hull); wings.name = "Wings";
  wings.position.set(0.02, -0.03, 0); wings.rotation.x = 0; plane.add(wings);
  // Winglets
  for (const side of [1, -1]) {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.008), m.hull);
    wl.name = "Winglet"; wl.position.set(-0.17, 0.0, 0.49 * side); wl.rotation.z = -0.35; plane.add(wl);
  }
  // Empennage horizontal
  const tailGeo = mergeGeometries([wing(0.17, 0.1, 0.045, 0.1, 0.009, 1), wing(0.17, 0.1, 0.045, 0.1, 0.009, -1)].map(g => g.toNonIndexed()));
  const tail = new THREE.Mesh(tailGeo, m.hull); tail.name = "Stabilizer"; tail.position.set(-0.41, 0.012, 0); plane.add(tail);
  // Dérive
  const f = new THREE.Shape();
  f.moveTo(0, 0); f.lineTo(-0.1, 0.17); f.lineTo(-0.155, 0.17); f.lineTo(-0.16, 0); f.closePath();
  const finGeo = new THREE.ExtrudeGeometry(f, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 2 });
  finGeo.translate(0, 0, -0.005);
  const fin = new THREE.Mesh(finGeo, m.hull); fin.name = "Fin"; fin.position.set(-0.32, 0.04, 0); plane.add(fin);
  // Réacteurs sous les ailes
  const nac = [];
  const np = [[0, -0.075], [0.03, -0.07], [0.036, -0.03], [0.034, 0.05], [0.026, 0.075], [0, 0.07]];
  for (const [r, y] of np) nac.push(new THREE.Vector2(r, y));
  for (const side of [1, -1]) {
    const eng = new THREE.Group(); eng.name = "Engine";
    const shell = new THREE.Mesh(new THREE.LatheGeometry(nac, 32).rotateZ(-Math.PI / 2), m.hull);
    const intake = new THREE.Mesh(new THREE.CircleGeometry(0.028, 32).rotateY(Math.PI / 2), m.dark);
    intake.position.x = 0.0705;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.02, 16).rotateZ(-Math.PI / 2), m.metal);
    spinner.position.x = 0.072;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.008), m.hull); pylon.position.set(-0.01, 0.03, 0);
    eng.add(shell, intake, spinner, pylon);
    eng.position.set(0.02, -0.075, 0.17 * side);
    plane.add(eng);
  }
  // Hublots et cockpit
  const win = [];
  for (let i = 0; i < 18; i++) for (const side of [1, -1]) {
    const b = new THREE.SphereGeometry(0.0075, 8, 6); b.scale(1.2, 1.4, 0.5);
    b.translate(0.28 - i * 0.03, 0.018, side * 0.0605); win.push(b);
  }
  for (const side of [1, -1]) {
    const c = new THREE.BoxGeometry(0.035, 0.016, 0.01); c.translate(0.43, 0.026, side * 0.03);
    c.rotateY(0); win.push(c);
  }
  const windows = new THREE.Mesh(mergeGeometries(win.map(g => g.toNonIndexed())), m.dark); windows.name = "Windows"; plane.add(windows);
  return plane;
}

/* ---------- Repère (pin) doré ---------- */
function makePin(m) {
  const s = new THREE.Shape();
  // goutte : cercle de rayon 1 centré en (0,1.2), pointe en (0,-0.4)
  s.moveTo(0, -0.45);
  s.bezierCurveTo(-0.35, 0.15, -1.0, 0.65, -1.0, 1.25);
  s.absarc(0, 1.25, 1.0, Math.PI, 0, true);
  s.bezierCurveTo(1.0, 0.65, 0.35, 0.15, 0, -0.45);
  const hole = new THREE.Path(); hole.absarc(0, 1.25, 0.46, 0, Math.PI * 2, false); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelSegments: 4, curveSegments: 28 });
  g.translate(0, 0, -0.21);
  const pin = new THREE.Mesh(g, m.goldBright); pin.name = "Pin";
  pin.scale.setScalar(0.22);
  pin.position.set(0.06, 1.02, 0.18);
  return pin;
}

/* ---------- Assemblage + animations (clips glTF) ---------- */
export function buildLogo(tex) {
  const m = makeMaterials(tex);
  const root = new THREE.Group(); root.name = "PlanVoyageLogo";
  const globe = makeGlobe(m); root.add(globe);

  // Orbite inclinée (comme la référence : descend vers la gauche)
  const orbitTilt = new THREE.Group(); orbitTilt.name = "OrbitTilt";
  orbitTilt.rotation.set(0.32, 0, 0.36);
  root.add(orbitTilt);
  const orbitSpin = new THREE.Group(); orbitSpin.name = "OrbitSpin"; orbitTilt.add(orbitSpin);
  const orbit = new THREE.Mesh(ribbon(1.5, 0.006, 0.16, 0.034, 360, 18, Math.PI * 0.55), m.gold); orbit.name = "Orbit"; orbitSpin.add(orbit);
  const fine = new THREE.Mesh(ribbon(1.68, 0.004, 0.012, 0.004, 240, 8, Math.PI * 0.2), m.goldBright); fine.name = "OrbitFine"; orbitSpin.add(fine);

  // Avion qui suit l'orbite (pivot = axe de l'orbite)
  const flight = new THREE.Group(); flight.name = "FlightPivot"; orbitTilt.add(flight);
  const plane = makeAirplane(m);
  plane.scale.setScalar(1.05);
  // sur l'orbite (rayon 1.5), dans le sens de rotation, légèrement au-dessus du ruban
  plane.position.set(1.5, 0.1, 0);
  plane.rotation.set(0.0, -Math.PI / 2, 0.28); // nez tangent à l'orbite, petite inclinaison
  flight.add(plane);
  flight.rotation.y = -0.55; // position de départ : devant à droite, comme la référence

  const pin = makePin(m); root.add(pin);

  // Clips d'animation (boucles indépendantes)
  const turn = (name, node, axis, dur, dir = 1) => {
    const keys = [0, 0.25, 0.5, 0.75, 1], vals = [];
    const b = node.quaternion.clone();
    for (const k of keys) vals.push(...new THREE.Quaternion().multiplyQuaternions(b, new THREE.Quaternion().setFromAxisAngle(axis, dir * k * Math.PI * 2)).toArray());
    return new THREE.AnimationClip(name, dur, [new THREE.QuaternionKeyframeTrack(node.name + ".quaternion", keys.map(k => k * dur), vals)]);
  };
  const Y = new THREE.Vector3(0, 1, 0);
  const clips = [
    turn("LogoSpin360", root, Y, 14),
    turn("GlobeSpin", globe, Y, 40),
    turn("OrbitSpin", orbitSpin, Y, 9, -1),
    turn("Flight", flight, Y, 7, -1)
  ];
  // Repère : léger rebond
  const bob = new THREE.AnimationClip("PinFloat", 2.4, [new THREE.VectorKeyframeTrack("Pin.position", [0, 1.2, 2.4],
    [pin.position.x, pin.position.y, pin.position.z, pin.position.x, pin.position.y + 0.05, pin.position.z, pin.position.x, pin.position.y, pin.position.z])]);
  clips.push(bob);
  return { root, clips };
}

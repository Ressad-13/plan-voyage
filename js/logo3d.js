// Plan Voyage — affichage du logo 3D (Three.js, chargé seulement quand on en a besoin).
// Le modèle vient de assets/logo3d/plan-voyage-logo.glb (fabriqué par tools/logo3d/).
// Lumières, halo bleu et atmosphère sont ajoutés ici, à l'affichage.
//
//   const logo = await PVLogo3D.mount(element, { interactive: true, intro: true });
//   logo.dispose();
//
// Options : interactive (tourner au doigt), intro (entrée animée), still (image fixe,
// pour générer les icônes), transparent (fond transparent), quality ("auto" | "high" | "low").
const BASE = new URL("../", import.meta.url);
const asset = p => new URL(p, BASE).href;

let libs;
async function loadLibs() {
  if (!libs) libs = Promise.all([
    import("./vendor/three/three.module.min.js"),
    import("./vendor/three/GLTFLoader.js"),
    import("./vendor/three/RoomEnvironment.js")
  ]).then(([THREE, { GLTFLoader }, { RoomEnvironment }]) => ({ THREE, GLTFLoader, RoomEnvironment }));
  return libs;
}

// Préchargement : bibliothèque + modèle téléchargés dès l'ouverture de l'app (avant l'animation)
let pending = null;
const GLB = () => asset("assets/logo3d/plan-voyage-logo.glb");
export function preload() {
  if (!pending) pending = loadLibs().then(({ GLTFLoader }) => new GLTFLoader().loadAsync(GLB()));
  return pending;
}

function glowTexture(THREE, inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, inner); r.addColorStop(0.45, outer); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function mount(el, opts = {}) {
  const { THREE, GLTFLoader, RoomEnvironment } = await loadLibs();
  const o = Object.assign({ interactive: false, intro: false, still: false, transparent: true, halo: true, quality: "auto" }, opts);
  const lowPower = o.quality === "low" || (o.quality === "auto" && (navigator.hardwareConcurrency || 4) <= 4 && /iPhone|Android/.test(navigator.userAgent));

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: o.transparent, preserveDrawingBuffer: !!o.still, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.still ? 3 : lowPower ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  if (!o.transparent) renderer.setClearColor(0x05090F, 1);
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.42, 7.4); camera.lookAt(0, 0.1, 0);

  // Lumières : clé chaude en haut à gauche, contre-jours bleus électriques
  scene.add(new THREE.AmbientLight(0x2A3D66, 0.5));
  const key = new THREE.DirectionalLight(0xFFF1DA, 1.7); key.position.set(-3, 4, 5); scene.add(key);
  const rimL = new THREE.DirectionalLight(0x2F7BFF, 3.2); rimL.position.set(-5, 1, -4); scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0x3D8BFF, 2.6); rimR.position.set(5, -1, -3); scene.add(rimR);
  const fill = new THREE.PointLight(0xFFC27A, 6, 8); fill.position.set(2.2, 1.6, 2.4); scene.add(fill);

  // Modèle 3D
  let gltf;
  if (pending) { gltf = await pending.catch(() => null); pending = null; } // un modèle préchargé ne sert qu'une fois
  if (!gltf) gltf = await new GLTFLoader().loadAsync(GLB());
  const holder = new THREE.Group(); scene.add(holder);
  const logo = gltf.scene; holder.add(logo);
  let globeMat = null;
  logo.traverse(n => { if (n.material && n.material.name === "GlobeNuit") globeMat = n.material; });
  globeMat.emissiveIntensity = 3.2; globeMat.envMapIntensity = 0.25; globeMat.color.setScalar(1);
  logo.traverse(n => { if (n.material && /^Or/.test(n.material.name)) n.material.envMapIntensity = 1.1; });

  // Atmosphère bleue (effet de bord, Fresnel)
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.05, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x2F86FF) }, k: { value: 1.0 } },
    vertexShader: "varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader: "uniform vec3 c;uniform float k;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-abs(dot(vN,vV)),4.0);gl_FragColor=vec4(c*f*2.2*k,f*k);}"
  }));
  holder.add(atmo);
  // Liseré bleu sur le globe lui-même (côté face)
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1.003, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x3C8DFF) } },
    vertexShader: "varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader: "uniform vec3 c;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-max(dot(vN,vV),0.),6.0);gl_FragColor=vec4(c*f*0.9,f);}"
  }));
  holder.add(rim);
  // Halo derrière le globe
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "rgba(60,140,255,.55)", "rgba(30,90,220,.18)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(4.6, 4.6, 1); halo.position.set(0, 0, -1.2); if (o.halo) holder.add(halo);
  // Éclat doré sous le repère
  const pinGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "rgba(255,210,140,.9)", "rgba(255,170,60,.2)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pinGlow.scale.set(0.5, 0.5, 1); pinGlow.position.set(0.06, 0.98, 0.3); logo.add(pinGlow);

  // Animations du modèle (clips glTF indépendants)
  const mixer = new THREE.AnimationMixer(logo);
  const clip = n => gltf.animations.find(a => a.name === n);
  const actions = {};
  for (const n of ["LogoSpin360", "GlobeSpin", "OrbitSpin", "Flight", "PinFloat"]) {
    const c = clip(n); if (c) { actions[n] = mixer.clipAction(c); actions[n].play(); }
  }

  // Interaction : glisser pour tourner, inertie, reprise douce de la rotation automatique
  let yaw = 0, pitch = 0, vy = 0, vp = 0, drag = null, idle = 0;
  const cv = renderer.domElement;
  if (o.interactive) {
    cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; vy = vp = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
      vy = dx * 0.012; vp = dy * 0.006; yaw += vy; pitch = Math.max(-0.5, Math.min(0.5, pitch + vp)); idle = 0;
    });
    const up = () => { drag = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  }

  // Taille
  function resize() {
    const w = el.clientWidth || 300, h = el.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // garde tout le logo visible quel que soit le format
    const fitW = 4.4, fitH = 4.0, d = Math.max(fitH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), fitW / 2 / Math.tan(Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)));
    camera.position.set(0, 0.42 * d / 7.4, d); camera.lookAt(0, 0.1, 0);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(el);

  // Boucle
  const clock = new THREE.Clock(); let raf = 0, t0 = performance.now(), running = true, introT = o.intro ? 0 : 1;
  const ease = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    mixer.update(dt);
    if (o.intro) {
      introT = (performance.now() - t0) / 1000;
      const k = ease(introT / 1.6);
      holder.scale.setScalar(0.55 + 0.45 * k);
      holder.rotation.y = yaw + (1 - k) * -2.4;
      atmo.material.uniforms.k.value = k;
      halo.material.opacity = k;
    } else holder.rotation.y = yaw;
    if (!drag) { vy *= 0.94; vp *= 0.9; yaw += vy; pitch *= 0.96; idle += dt; }
    holder.rotation.x = pitch;
    // reflet doré qui pulse sur le repère
    pinGlow.material.opacity = 0.65 + 0.35 * Math.sin(performance.now() / 600);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  if (o.still) { mixer.update(0); holder.rotation.y = o.yaw || 0; renderer.render(scene, camera); }
  else raf = requestAnimationFrame(frame);

  // Pause quand l'onglet est caché (batterie)
  const vis = () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (!o.still && !running) { running = true; clock.getDelta(); raf = requestAnimationFrame(frame); } };
  document.addEventListener("visibilitychange", vis);

  return {
    canvas: cv, renderer,
    setTime(sec) { // pour enregistrer une vidéo image par image
      running = false; cancelAnimationFrame(raf);
      for (const a of Object.values(actions)) a.time = sec % a.getClip().duration;
      mixer.update(0);
      if (o.intro) { const k = ease(sec / 1.6); holder.scale.setScalar(0.55 + 0.45 * k); holder.rotation.y = (1 - k) * -2.4; atmo.material.uniforms.k.value = k; halo.material.opacity = k; }
      pinGlow.material.opacity = 0.65 + 0.35 * Math.sin(sec * 1000 / 600);
      renderer.render(scene, camera);
    },
    // Film au défilement (page vitrine) : la position de défilement fixe l'image, rien ne tourne tout seul.
    scrub(sec, turn) {
      running = false; cancelAnimationFrame(raf);
      for (const a of Object.values(actions)) a.time = sec % a.getClip().duration;
      mixer.update(0);
      holder.rotation.y = turn || 0; holder.rotation.x = 0;
      atmo.material.uniforms.k.value = 1; halo.material.opacity = 1;
      pinGlow.material.opacity = 0.65 + 0.35 * Math.sin(sec * 1000 / 600);
      renderer.render(scene, camera);
    },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
      scene.traverse(n => { if (n.geometry) n.geometry.dispose(); const m = n.material; if (m) [].concat(m).forEach(x => { for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose(); x.dispose(); }); });
      env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); cv.remove();
    }
  };
}

export function supported() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
}

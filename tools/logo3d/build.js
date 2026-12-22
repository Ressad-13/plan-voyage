// Exporte le logo 3D en GLB (binaire glTF 2.0, textures et animations incluses).
// Usage : python3 -m http.server 8080 à la racine, ouvrir http://localhost:8080/tools/logo3d/build.html,
// cliquer sur « Télécharger », puis remplacer assets/logo3d/plan-voyage-logo.glb.
import * as THREE from "../../js/vendor/three/three.module.min.js";
import { GLTFExporter } from "./vendor/GLTFExporter.js";
import { buildLogo } from "./model.js";

const load = url => new Promise((ok, ko) => new THREE.TextureLoader().load(url, t => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.mimeType = "image/jpeg"; ok(t);
}, undefined, ko));

const [color, lights] = await Promise.all([load("../../assets/logo3d/textures/globe_color.jpg"), load("../../assets/logo3d/textures/globe_lights.jpg")]);
const { root, clips } = buildLogo({ color, lights });
const scene = new THREE.Scene(); scene.name = "PlanVoyage"; scene.add(root);
scene.updateMatrixWorld(true);
const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: clips, onlyVisible: true, maxTextureSize: 2048 });
const blob = new Blob([glb], { type: "model/gltf-binary" });
window.__glb = glb;
document.getElementById("st").textContent = "Modèle prêt : " + Math.round(glb.byteLength / 1024) + " Ko";
const dl = document.getElementById("dl"); dl.hidden = false;
dl.onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "plan-voyage-logo.glb"; a.click(); };

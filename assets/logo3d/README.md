# Logo 3D Plan Voyage

Modèle 3D réel (géométrie, matériaux, animations), pas une image qui pivote.

| Fichier | Rôle |
|---|---|
| `plan-voyage-logo.glb` | Modèle complet (glTF 2.0 binaire) : globe, anneau orbital doré, avion, repère, textures et 5 animations |
| `textures/globe_color.jpg` | Continents et océans (2048 × 1024) |
| `textures/globe_lights.jpg` | Lumières des villes, dorées (sert de texture émissive) |
| `../brand/logo-3d.webp` | Version fixe (repli sans WebGL, partages) |
| `../brand/logo-mark.png` | Petite version pour la barre du haut |
| `../icons/*.png` | Icônes d'application (180, 192, 512, 512 « maskable ») |

## Objets et animations du GLB

- `Globe` (matériau `GlobeNuit`), `OrbitTilt` → `OrbitSpin` (anneaux `Orbit`, `OrbitFine`) et `FlightPivot` → `Airplane`, `Pin`.
- Animations indépendantes : `LogoSpin360` (tour complet, 14 s), `GlobeSpin` (40 s), `OrbitSpin` (9 s), `Flight` (avion autour du globe, 7 s), `PinFloat` (2,4 s).
- Matériaux PBR : or métallique (`Or`, `OrClair`), fuselage blanc métallisé avec vernis (`Carlingue`), réacteurs (`MetalBrosse`), hublots (`Hublots`).

## Affichage dans l'app

`js/logo3d.js` (module chargé à la demande, Three.js local dans `js/vendor/three/`) ajoute ce qui dépend de l'écran : éclairage (lumière d'ambiance de studio, lumière dorée, contre-jours bleu électrique), atmosphère bleue (shader de Fresnel), halo, rotation au doigt avec inertie, pause quand l'onglet est caché, définition limitée sur téléphone, `dispose()` qui rend le contexte WebGL.

```js
const m = await import("./js/logo3d.js");
if (m.supported()) {
  const logo = await m.mount(element, { interactive: true, intro: true });
  // ... plus tard
  logo.dispose();
}
```

## Modifier le logo

1. Changer la forme ou les couleurs dans `tools/logo3d/model.js` (tout est commenté : globe, anneau, avion, repère, animations).
2. Lancer un serveur depuis la racine (`python3 -m http.server 8080`) et ouvrir `http://localhost:8080/tools/logo3d/build.html`, puis « Télécharger le GLB ».
3. Remplacer `assets/logo3d/plan-voyage-logo.glb`. Facultatif : alléger avec `npx @gltf-transform/cli weld` puis `quantize` (aucun décodeur supplémentaire nécessaire).
4. Vérifier avec `tools/logo3d/preview.html` (paramètres : `?intro`, `?still`, `?opaque`, `?clear`, `?nohalo`, `&yaw=0.5`).
5. Refaire les versions fixes : capture de `preview.html?clear` (fond transparent) puis icônes ; augmenter `VERSION` dans `sw.js`.

Le GLB s'ouvre aussi dans Blender (Fichier › Importer › glTF 2.0) pour retoucher le modèle à la main, puis Fichier › Exporter › glTF 2.0 (.glb) en gardant les animations.

## Sources et licences

- Textures du globe : NASA (Black Marble, Blue Marble), domaine public, via les exemples du module open source three-globe ; recolorées pour la charte. Voir `assets/photos/CREDITS.md`.
- Three.js r170 : licence MIT (`js/vendor/three/LICENSE`).

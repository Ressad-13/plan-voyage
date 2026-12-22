# Bibliothèques embarquées

## three-intro.min.js
- Three.js 0.188.0 (licence MIT, voir `THREE-LICENSE.txt`), réduit aux seules classes utilisées par `js/intro3d.js` (cinématique d'ouverture), avec `EffectComposer`, `RenderPass`, `UnrealBloomPass` et `OutputPass`.
- Fichier embarqué ici (pas de CDN) : pas de changement de CSP, fonctionne hors ligne, chargé seulement quand l'intro se joue.
- Pour le refaire après avoir ajouté une classe `T.Xxx` dans `js/intro3d.js` :
  ```sh
  npm i three@0.188.0 esbuild
  # entry.js : export { <classes T.Xxx utilisées> } from "three"; + les 4 passes de three/examples/jsm/postprocessing
  npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three-intro.min.js
  ```

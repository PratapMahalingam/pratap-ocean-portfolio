# Third-party assets

## barramundi.glb

- **Source:** "Barramundi Fish" from the Khronos glTF Sample Assets (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BarramundiFish)
- **Author:** Microsoft (2017)
- **Licence:** CC0 1.0 Universal (public domain dedication), as stated in the model's `metadata.json`. No attribution is required; it is given here anyway.
- **Changes:** textures resized to 512 px and re-encoded as WebP with `@gltf-transform/cli` (12.5 MB → 219 KB). At load time the mesh is re-oriented, centred and scaled, and animated with a swimming wave in a vertex shader.

## three.js addons (`assets/vendor/three/addons/`)

`GLTFLoader.js`, `BufferGeometryUtils.js` and `SkeletonUtils.js` from the `three` npm package, version 0.183.2. MIT licence, © 2010–2026 three.js authors. Import paths rewritten to the vendored copy.

## Everything else

The blue tangs, lanternfish, manta, turtle, jellyfish, whale and kelp are built in code (`assets/js/creatures.js`, `assets/js/marine.js`): geometry, painted skin textures and shaders are original to this site. No documentary footage or third-party imagery is used.

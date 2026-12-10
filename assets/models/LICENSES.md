# Third-party assets

## barramundi.glb

- **Source:** "Barramundi Fish" from the Khronos glTF Sample Assets (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BarramundiFish)
- **Author:** Microsoft (2017)
- **Licence:** CC0 1.0 Universal (public domain dedication), as stated in the model's `metadata.json`. No attribution is required; it is given here anyway.
- **Changes:** textures resized to 512 px and re-encoded as WebP, and the mesh simplified from 3,864 to 1,274 triangles, with `@gltf-transform/cli` (12.5 MB → 135 KB). At load time the mesh is re-oriented, centred and scaled, and animated with a swimming wave in a vertex shader.

## Reef photograph (`assets/media/plates/reef-*.webp`, `blue-*.webp`)

- **Source:** "Underwater photo of coral reef", Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Underwater_photo_of_coral_reef.jpg
- **Author:** Jerry Reid, U.S. Fish and Wildlife Service (as credited on the Commons file page).
- **Licence:** public domain: a work of a U.S. federal employee made as part of official duties (Commons licence field: "Public domain"). Credit is given in the site footer anyway.
- **Changes:** two nearby fish retouched out, cropped (landscape, tablet, portrait), the open water above the reef cropped and blurred for the `blue-*` plates, re-encoded as WebP without metadata. Graded and softened further in the shader at runtime.

## three.js addons (`assets/vendor/three/addons/`)

`GLTFLoader.js`, `BufferGeometryUtils.js` and `SkeletonUtils.js` from the `three` npm package, version 0.183.2. MIT licence, © 2010–2026 three.js authors. Import paths rewritten to the vendored copy.

## Everything else

The blue tangs, lanternfish, manta, turtle, jellyfish, whale and kelp are built in code (`assets/js/creatures.js`, `assets/js/marine.js`): geometry, painted skin textures and shaders are original to this site. No documentary footage or third-party imagery is used.

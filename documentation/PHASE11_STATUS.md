# Phase 11 — Professional PBR Material & Texture Studio

## Implemented
- Primitive meshes now use `MeshPhysicalMaterial` where supported, including editable clearcoat and clearcoat-roughness controls.
- Properties panel exposes Base Color, Roughness, Metalness, Clearcoat and Clearcoat Roughness.
- Per-object PBR image texture channels: Base Color, Normal, Roughness, Metallic and Ambient Occlusion.
- Texture maps can be loaded from the Android file picker, replaced and cleared independently.
- Texture tiling/repeat controls are available for X and Y.
- Color textures use sRGB; data textures use non-color space. Texture wrapping and mobile-safe anisotropy are configured.
- Ambient Occlusion maps get a `uv2` attribute copied from `uv` when available.
- Texture source data URLs, map presence, material parameters and tiling are included in object serialization and restored from project JSON.
- Texture input is limited to image files up to 8 MB for mobile stability.

## Important limitations
- This is a PBR material control and image-map workflow, not a node-based shader editor.
- Texture support depends on the mesh having usable UV coordinates. Primitive UVs are supported; arbitrary imported GLTF material editing and persistence of imported model binaries remain limited by earlier project architecture.
- Texture images are embedded as data URLs in project JSON/local storage. Large or numerous maps can exceed Android WebView local-storage quota; export project JSON for backup and use reasonably sized textures.
- No procedural texture painting, UV unwrap/editor, displacement tessellation, shader graphs, UDIM or texture baking yet.
- Android APK build and real-device rendering/file-picker behavior have not been runtime-tested in this environment.

## Validation
- `node --check` passed for `engine.js` and `app.js`.
- Static integration assertions verify PBR channels, file input, UI controls and serialization hooks.
- ZIP integrity checked after packaging.

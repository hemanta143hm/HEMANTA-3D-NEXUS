# HEMANTA 3D NEXUS

Android-only 3D creation studio.

- Android shell: Kotlin + WebViewAssetLoader
- Editor: HTML, CSS, JavaScript
- 3D engine: Three.js r170
- Development: Termux; APK build: GitHub Actions (Java 17 / Gradle 8.9 / Android SDK 35)

## Phase 1
- Android application shell and local asset loading
- Project creation, local project list and JSON export/import
- Editor layout, Outliner, Properties and timeline shell

## Phase 2 implementation
- Real WebGL 3D viewport with orbit, pan, zoom and perspective/front views
- 3D grid, XYZ axes and studio lighting
- Cube, sphere, cylinder, cone, torus and plane primitives
- Viewport object selection and Outliner synchronization
- Move, rotate and scale interaction tools; G/R/S shortcuts and X/Y/Z move constraints
- Numeric location, rotation and scale fields in Properties
- GLB and self-contained GLTF import into the active scene
- Frame selected, delete, duplicate shortcut, undo and redo
- Mobile-aware pixel ratio and viewport resize handling

## Current limitations (not represented as finished features)
- Vertex/edge/face mesh editing, extrusion, inset, bevel and loop cuts are not implemented yet.
- Sculpting, UV editing, material node editor, rigging, keyframe animation and final renderer are future phases.
- GLTF files that depend on separately linked external texture or binary files are not guaranteed to load; GLB is preferred. Imported model bytes are held in the current session and are not embedded into saved project JSON yet.
- Android APK build and on-device WebGL/file-picker runtime still need verification on a device.

## Build
Run `gradle assembleDebug` with Android SDK platform 35 and build-tools 35.0.0 installed, or use the GitHub Actions workflow after pushing the project to GitHub.


## Phase 3 — Modeling foundation

Phase 3 adds visible Object/Edit mode controls, vertex/edge/face selection foundations, direct vertex movement, triangle-face extrusion, material controls (base color/roughness/metalness), Apply Transform, and primitive geometry/material persistence in project JSON. See [`documentation/PHASE3_STATUS.md`](documentation/PHASE3_STATUS.md) for the exact implemented scope and limitations.


## Phase 5 — transform animation foundation

Phase 5 adds per-object location/rotation/scale keyframes, timeline markers, keyframe insertion/deletion/navigation, linear interpolation, playback and animation JSON persistence. It does not yet include armature rigging, skinning, IK, graph editor curves, NLA or imported GLTF clip editing. See [`documentation/PHASE5_STATUS.md`](documentation/PHASE5_STATUS.md).

## Phase 5 — transform animation foundation

Phase 5 adds per-object location/rotation/scale keyframes, timeline markers, keyframe insertion/deletion/navigation, linear interpolation, playback and animation JSON persistence. It does not yet include armature rigging, skinning, IK, graph editor curves, NLA or imported GLTF clip editing. See [`documentation/PHASE5_STATUS.md`](documentation/PHASE5_STATUS.md).

## Phase 6 — Scene, Lighting & Camera Studio

Phase 6 adds live world-background, ambient/key/fill lighting, tone exposure and camera field-of-view controls. These settings are stored in project JSON and restored when projects are opened. See `documentation/PHASE6_STATUS.md` for implemented features, workflow and known limitations.

## Phase 7 — Lighting, Shadows & Still Render Export

Phase 7 adds real-time shadow maps, a shadow-receiving studio ground plane, adjustable spot and point fill lights, shadow toggling, viewport quality presets, and PNG still-render export through Android's system save dialog. The still export is a viewport-resolution raster render, not an offline/path-traced renderer. See `documentation/PHASE7_STATUS.md` for scope and limitations.


## Phase 8 — Scene Outliner Visibility & Object Locks

Phase 8 adds per-object visibility and lock controls directly in the Scene Outliner. Hidden objects are removed from viewport interaction; locked objects cannot be transformed, duplicated or deleted until unlocked. Visibility and lock state are serialized and restored with project object data. See `documentation/PHASE8_STATUS.md` for details and limitations.


## Phase 10 — Advanced Environment & Lighting Studio

Phase 10 adds five procedural equirectangular environment looks, image-based environment reflections/lighting through Three.js, adjustable environment strength and viewport background visibility, directional key-light azimuth/elevation controls, and editable key/fill light colors. Scene settings are saved and restored with project JSON. These maps are procedural studio environments, not photographic HDRI/EXR assets; path tracing, GI, ray-traced reflections, denoising and offline rendering remain future work. See `documentation/PHASE10_STATUS.md` for exact scope and limitations.


## Phase 11 — Professional PBR Materials & Texture Maps

Phase 11 adds per-object Base Color, Normal, Roughness, Metallic and Ambient Occlusion image maps, file-picker loading/replacement/clearing, texture tiling, and clearcoat controls on physical materials. Material parameters and texture data URLs are serialized into project object JSON and restored when the project is opened. Texture images are limited to 8 MB each; local-storage quota remains a constraint, so keep textures optimized and export project JSON backups. This is not yet a node-based shader editor or UV painting system. See `documentation/PHASE11_STATUS.md`.

## Phase 12 — Cinematic Real-Time Post-Processing

Phase 12 adds a render-target based fullscreen post-processing pass with adjustable screen-space bloom approximation, vignette, saturation, contrast, brightness, chromatic aberration and film grain. A dedicated Render FX panel exposes the controls and presets; settings persist with scene/project JSON, and PNG still export uses the same effect pass. This is a lightweight real-time effects pipeline, not a path-traced renderer or full Blender compositor. Depth of field, motion blur, denoising and render layers remain future work. See `documentation/PHASE12_STATUS.md` for details and limitations.


## Phase 13 — Advanced High-Resolution Render Studio

Adds HD/Full HD/QHD/4K still render presets, WebGL2 MSAA selection, Phase 12 post-processing integration, render settings persistence and mobile GPU/megapixel limits. This remains a raster renderer, not path tracing. See `documentation/PHASE13_STATUS.md`.


## Phase 14 — Animation Render Studio
- Animation PNG frame sequence ZIP export (up to 12 frames per batch).
- Real-time WebM viewport recording with configurable frame range and FPS.
- Queue progress/cancel controls and Android save dialogs.
- See `documentation/PHASE14_STATUS.md` for limitations and validation.


## Phase 15 — Advanced Modeling Modifier Stack
Adds a non-destructive modifier stack for supported mesh objects: Mirror (X/Y/Z), linear triangle Subdivision (1–2 levels), Wireframe and Smooth Normals. Modifiers can be enabled/disabled, removed or baked into geometry. Stack and base geometry persist in project JSON. This is not yet a complete Blender modifier system: UV/skin/morph data are not preserved, subdivision is not Catmull–Clark, and bevel/solidify/array/boolean/decimate remain future work. See `documentation/PHASE15_STATUS.md`.

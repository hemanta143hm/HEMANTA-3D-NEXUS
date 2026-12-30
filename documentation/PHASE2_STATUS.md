# Phase 2 — implementation status

## Implemented in source

- Three.js r170 WebGL renderer and 16:9 viewport integration.
- OrbitControls for touch/mouse orbit, pan and zoom.
- Grid, XYZ axes and ambient/directional studio lights.
- Primitive creation: cube, sphere, cylinder, cone, torus and plane.
- Viewport picking and synchronized Outliner selection.
- Move, rotate and scale tool modes; move drag works on a camera-facing plane, with X/Y/Z keyboard constraints.
- Numeric location, rotation and scale editing in the Properties panel.
- GLB and self-contained GLTF import through GLTFLoader.
- Delete, duplicate shortcut (Ctrl/Cmd+D), undo and redo.
- Perspective/front camera views and frame-selected.
- Responsive renderer resizing and capped device pixel ratio for mobile performance.

## Not included in Phase 2

- Blender-style vertex/edge/face edit mode and mesh operations (extrude, inset, bevel, loop cut).
- Sculpt mode, UV editor, node materials, rigging, animation keyframes and final rendering.
- Durable storage of imported GLB/GLTF binary data inside project files. Imported model data is session-only at this stage; primitive scene transforms are saved in project JSON.

## Verification performed

- JavaScript syntax check passed for `app.js` and ES module `engine.js`.
- Static HTML ID reference check passed (no duplicate IDs or missing IDs referenced by the app controller).
- Three.js, OrbitControls, GLTFLoader and BufferGeometryUtils assets are present.
- ZIP archive integrity test passed after packaging.

## Verification still required

- Android Gradle APK build, install and real-device WebView/WebGL testing. The build environment used to prepare this archive did not have Gradle/Android SDK available.
- Touch interaction, GLB/GLTF test files, and low-memory Android device performance need on-device validation.

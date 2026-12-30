# HEMANTA 3D NEXUS — Phase 3

## Implemented in this source package

- Visible Object/Edit mode controls in the editor workspace.
- Edit-mode vertex selection with draggable vertex positioning for editable mesh objects.
- Edge selection highlighting and face selection highlighting.
- Triangle-face extrusion that adds a cap and connecting side faces to the selected mesh geometry.
- Object material controls for base color, roughness and metalness.
- Apply Transform bakes a selected mesh object's position/rotation/scale into its geometry.
- Primitive mesh geometry and basic material properties are serialized into the local project data and restored when the project is reopened.
- Modeling controls remain visible in the editor instead of being hidden in a nested menu.

## Known limitations — not represented as completed

- Edge selection currently highlights the nearest edge but does not provide edge-loop, edge-slide or edge-bevel operations.
- Face extrusion works on the selected triangle of the current mesh geometry. It is not a full Blender-grade region extrusion or topology solver; complex indexed/UV/seamed assets may need additional topology handling.
- Vertex editing is direct vertex movement; proportional editing, snapping, vertex merge and robust manifold tools are not included.
- Imported GLB/GLTF files load into the live scene, but their complete embedded textures, skeletons, animations and binary source are not yet embedded in the project JSON. Imported model persistence is therefore not complete.
- Sculpting, UV editing, node materials, rigging, animation keyframes, physics, compositing and final production rendering are not included in this phase.
- Android APK compilation and on-device runtime/performance testing have not been performed in this environment.

## Verification performed

- `node --check` passed for `app.js` and `engine.js`.
- Source archive integrity checked after packaging.

This is an incremental implementation package, not a claim of full Blender or Prisma3D feature parity.

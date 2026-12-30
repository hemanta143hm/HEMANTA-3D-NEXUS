# HEMANTA 3D NEXUS — Phase 8: Scene Outliner Visibility & Object Locks

## Implemented in this source package
- Scene Outliner now renders each scene object as a row with a dedicated selection control.
- Per-object visibility toggle hides/shows the real Three.js scene object.
- Per-object lock toggle prevents viewport transform dragging, numeric transform edits, duplication and deletion while locked.
- Hidden objects are excluded from normal raycast selection because Three.js skips invisible object branches.
- Outliner state buttons expose accessible labels and tooltips.
- Object visibility and lock state are included in object serialization and project save data, then restored when the project is reopened.
- Properties panel displays the selected object's current visible/hidden and locked/editable state.

## Workflow
1. Select an object in the Outliner or viewport.
2. Tap the eye control to hide/show it.
3. Tap the lock control to prevent accidental edits; tap again to unlock.
4. Save/export the project. Object states are included in the project data.

## Known limitations
- This phase adds per-object visibility and lock state, not a full multi-collection hierarchy.
- Imported GLTF model bytes and external linked textures are still not embedded in project JSON.
- Object lock does not yet provide a separate render-only visibility channel.
- APK build and Android device runtime have not been tested in this environment.

## Verification
- JavaScript syntax checked with Node.js.
- Source integration and ZIP integrity checked after packaging.

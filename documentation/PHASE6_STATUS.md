# HEMANTA 3D NEXUS — Phase 6: Scene, Lighting & Camera Studio

## Implemented
- Scene/world background color control in the Properties panel.
- Independent ambient, key and fill light intensity controls.
- Tone-mapping exposure control.
- Perspective camera field-of-view control with projection update.
- Live updates in the 3D viewport while sliders are adjusted.
- Scene settings persist in the project JSON and restore when a project is opened.
- Defaults are applied when creating a new project and when opening older projects without Phase 6 settings.
- Controls remain available when no scene object is selected.

## Workflow
1. Open a project and select the Properties tab.
2. Use Scene & Camera controls to set the world background, lighting balance, exposure and camera FOV.
3. Save the project. Scene settings are stored with the project and restored on reopen.

## Known limitations
- This phase does not add physically based HDRI environments, shadow-map lighting, area/spot lights, light-object manipulation, camera object creation, depth of field, motion blur or a final offline renderer.
- GLTF embedded textures/animations and imported model persistence are still limited by earlier phases.
- No Android APK build, device WebGL test, touch test or long-session performance test has been run in this environment.

## Verification
- `node --check` passed for `app.js` and `engine.js`.
- Scene settings API and Properties controls are present and connected.
- Project save/open paths include scene settings with backward-compatible defaults.
- ZIP archive integrity check passed.

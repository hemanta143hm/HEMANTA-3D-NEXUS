# HEMANTA 3D NEXUS — Phase 7: Lighting, Shadows & Still Render Export

## Implemented in this source package
- Real-time shadow-map support using Three.js PCF soft shadows.
- Main directional key light casts shadows; primitive and imported mesh objects cast and receive shadows.
- Studio ground plane receives shadows while remaining outside the editable object Outliner.
- Additional controllable Spot Light and Point Light in the scene lighting rig.
- Scene & Camera properties now expose Spot Light and Point Light intensity controls.
- Real-time shadow enable/disable control.
- Viewport quality presets (Performance, Balanced, High Quality) adjust pixel ratio and directional shadow-map resolution within the device pixel-ratio cap.
- Still render export: renders the current camera view without viewport grid, axes or selection outline and opens Android's system save dialog for a PNG file.
- New lighting, shadow and quality settings are included in the existing scene-settings project JSON and restore through the Phase 6 settings path.

## Workflow
1. Open a project and select Properties.
2. Adjust Spot Light and Point Light intensity, enable or disable real-time shadows, and choose a viewport quality preset.
3. Click Render in the top bar.
4. Choose a destination in Android's system document picker to save the still PNG.

## Known limitations — not represented as complete
- Still export uses the current viewport canvas resolution; it is not a high-resolution offline/path-traced renderer.
- No HDRI environment maps, physically based image-based lighting, area lights, volumetric lighting, ambient occlusion, denoising, render layers, render queue or animation/video rendering.
- The spotlight and point light are fixed studio rig lights; they are not independent Outliner objects and cannot yet be moved/animated by the user.
- Shadow quality and performance depend on Android GPU/WebView WebGL implementation; low-end devices may need Performance mode or shadows disabled.
- Android APK build, on-device save-dialog flow, WebGL shadow rendering and long-session performance have not been tested in this environment.

## Verification performed
- `node --check` passed for `app.js` and `engine.js`.
- Render button is connected to `Nexus3D.renderStill()` and Android `NexusAndroid.saveRenderImage()`.
- Android bridge includes a PNG document-save path using the system create-document picker.
- Scene controls call the engine API and persist returned scene settings into project data.
- ZIP archive integrity checked after packaging.

# Phase 12 — Cinematic Real-Time Post-Processing

## Implemented
- Added a WebGL render target and fullscreen shader pass to process the live Three.js scene before it reaches the viewport.
- Added adjustable screen-space glow/bloom approximation, vignette, saturation, contrast, brightness, chromatic aberration and animated film grain.
- Added a dedicated Render FX tab with enable/disable, numeric sliders, Reset FX and Cinematic preset controls.
- FX settings are included in scene settings and therefore travel with the existing project JSON save/restore path.
- Still PNG export now uses the same post-processing path as the live viewport.
- Render target dimensions follow the viewport drawing-buffer size and quality/pixel-ratio changes.

## Important limitations
- Bloom is a lightweight four-neighbour screen-space glow approximation, not a multi-resolution UnrealBloomPass or physically based light-transport effect.
- This phase does not implement depth of field, motion blur, lens distortion, true filmic color-management/LUT workflow, render layers, path tracing or denoising.
- The post-processing pass adds a second full-screen render and extra texture memory. Lower viewport quality or disable FX on slower phones.
- Android WebView GPU compatibility, sustained performance and visual output still require APK build and on-device testing.

## Validation
- `node --check app/src/main/assets/studio/js/engine.js`
- `node --check app/src/main/assets/studio/js/app.js`
- `node tests/phase12-static-check.mjs`
- ZIP archive integrity check after packaging.

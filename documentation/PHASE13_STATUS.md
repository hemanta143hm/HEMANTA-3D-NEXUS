# Phase 13 — Advanced High-Resolution Render Studio

## Implemented
- Dedicated Render Studio panel with HD, Full HD, QHD and 4K output presets.
- WebGL2 multisample anti-aliasing selection (off, 2x, 4x, 8x); unsupported sample counts fall back safely.
- Separate offscreen render path renders the scene and Phase 12 post-processing at output resolution without resizing the interactive viewport.
- PNG readback and vertical pixel conversion for export through Android save dialog / browser download fallback.
- Render settings persist through scene/project settings.
- Conservative 8.3-megapixel and GPU maximum-texture-size caps reduce mobile memory risk.
- Render status feedback and error handling.

## Limitations
- Raster/WebGL renderer, not path tracing or a Cycles replacement.
- MSAA requires WebGL2 and device GPU support.
- Transparent output is best-effort; environment/background and post-processing may remain opaque depending on GPU/browser.
- PNG only; render queue, denoising, render passes, EXR and animation rendering are not included.
- Android APK build and on-device validation remain outstanding.

## Validation
- `node --check app/src/main/assets/studio/js/engine.js`
- `node --check app/src/main/assets/studio/js/app.js`
- `node tests/phase13-static-check.mjs`
- ZIP archive integrity check.

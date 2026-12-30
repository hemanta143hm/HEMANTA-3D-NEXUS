import fs from 'node:fs';
import assert from 'node:assert/strict';
const base = new URL('../app/src/main/', import.meta.url);
const app = fs.readFileSync(new URL('assets/studio/js/app.js', base), 'utf8');
const html = fs.readFileSync(new URL('assets/studio/index.html', base), 'utf8');
const css = fs.readFileSync(new URL('assets/studio/css/style.css', base), 'utf8');
const kotlin = fs.readFileSync(new URL('java/com/hemanta/nexus/MainActivity.kt', base), 'utf8');
const checks = [
  ['animation frame range controls', html.includes('id="animationRenderStart"') && html.includes('id="animationRenderEnd"')],
  ['animation FPS control', html.includes('id="animationRenderFps"')],
  ['PNG sequence ZIP action', html.includes('id="renderFrameSequenceBtn"')],
  ['WebM video action', html.includes('id="renderAnimationVideoBtn"')],
  ['queue cancellation control', html.includes('id="cancelAnimationRenderBtn"')],
  ['queue progress UI', html.includes('id="animationRenderProgressBar"')],
  ['PNG frame count memory cap', app.includes('if (frameCount > 12)')],
  ['high-res frame rendering', app.includes('window.Nexus3D.renderHighQuality(settings)')],
  ['stored ZIP writer', app.includes('function makeStoredZip(files)')],
  ['frame-by-frame animation evaluation', app.includes('setFrame(frame); await animationDelay(25)')],
  ['WebM MediaRecorder support', app.includes('new MediaRecorder(stream, { mimeType')],
  ['viewport stream capture', app.includes('canvas.captureStream(range.fps)')],
  ['transform snapshot restore', app.includes('restoreTransformSnapshot(snapshot)')],
  ['Android ZIP save bridge', kotlin.includes('fun saveAnimationZip(dataUrl: String, filename: String)')],
  ['Android WebM save bridge', kotlin.includes('fun saveAnimationVideo(dataUrl: String, filename: String)')],
  ['Android SAF animation export', kotlin.includes('ANIMATION_EXPORT_REQUEST')],
  ['animation queue styles', css.includes('.nexus-animation-render') && css.includes('#animationRenderProgressBar')],
  ['queue buttons wired', app.includes('addEventListener("click", renderAnimationFrameSequence)') && app.includes('addEventListener("click", renderAnimationVideo)')]
];
for (const [name, passed] of checks) { assert.equal(passed, true, `Failed: ${name}`); console.log(`PASS ${name}`); }
console.log(`${checks.length} Phase 14 static integration assertions passed.`);

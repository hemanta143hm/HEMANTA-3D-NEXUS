import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('../app/src/main/assets/studio/', import.meta.url);
const engine = fs.readFileSync(new URL('js/engine.js', root), 'utf8');
const app = fs.readFileSync(new URL('js/app.js', root), 'utf8');
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const css = fs.readFileSync(new URL('css/style.css', root), 'utf8');
const checks = [
  ['render settings state', engine.includes('let renderConfig = { width: 1920, height: 1080, samples: 4, transparent: false }')],
  ['render settings serialized', engine.includes('render: { ...renderConfig }')],
  ['render settings restored', engine.includes('if (values.render && typeof values.render === \'object\')')],
  ['high resolution renderer', engine.includes('async function renderHighQuality(options = {})')],
  ['GPU texture limit', engine.includes('renderer.capabilities.maxTextureSize')],
  ['pixel safety cap', engine.includes('const maxPixels = 8294400')],
  ['WebGL2 multisampling', engine.includes('sceneTarget.samples = samples')],
  ['post FX included', engine.includes('renderer.render(postScene, postCamera)')],
  ['PNG readback', engine.includes('renderer.readRenderTargetPixels(outputTarget')],
  ['vertical pixel flip', engine.includes('(height - 1 - y) * rowSize')],
  ['transparent background support', engine.includes('if (options.transparent) scene.background = null')],
  ['render studio tab', html.includes('data-panel="render"')],
  ['resolution selector', html.includes('id="renderResolution"')],
  ['sample selector', html.includes('id="renderSamples"')],
  ['render action button', html.includes('id="renderHighQualityBtn"')],
  ['render controls wired', app.includes('addEventListener("click", runHighQualityRender)')],
  ['render status feedback', app.includes('renderProgress')],
  ['render panel routing', app.includes('button.dataset.panel === "render" ? "renderPanel"')],
  ['render panel styling', css.includes('.nexus-render-primary')]
];
for (const [name, passed] of checks) {
  assert.equal(passed, true, `Failed: ${name}`);
  console.log(`PASS ${name}`);
}
console.log(`${checks.length} Phase 13 static integration assertions passed.`);

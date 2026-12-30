import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const viewport = document.getElementById('mainViewport');
if (!viewport) throw new Error('NEXUS viewport not found');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171b25);
const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
camera.position.set(7, 6, 9);
let activeQuality = 'balanced';
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Phase 12: lightweight real-time cinematic post-processing pipeline.
// One scene render target + one fullscreen shader pass; effects are adjustable and serializable.
const postTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false });
postTarget.texture.name = 'NEXUS_PostFX_Color';
const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postUniforms = {
  tDiffuse: { value: postTarget.texture },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uEnabled: { value: 1 },
  uBloom: { value: 0.12 },
  uVignette: { value: 0.18 },
  uSaturation: { value: 1.04 },
  uContrast: { value: 1.03 },
  uBrightness: { value: 1.0 },
  uChromatic: { value: 0.0 },
  uGrain: { value: 0.0 }
};
const postMaterial = new THREE.ShaderMaterial({
  uniforms: postUniforms,
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uResolution; uniform float uTime;
    uniform float uEnabled; uniform float uBloom; uniform float uVignette;
    uniform float uSaturation; uniform float uContrast; uniform float uBrightness;
    uniform float uChromatic; uniform float uGrain; varying vec2 vUv;
    float luminance(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
    float noise(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*17.0)*43758.5453); }
    void main(){
      vec2 uv=vUv; vec2 px=1.0/max(uResolution,vec2(1.0));
      vec2 ca=(uv-0.5)*uChromatic*0.006;
      vec3 base;
      base.r=texture2D(tDiffuse,uv+ca).r;
      base.g=texture2D(tDiffuse,uv).g;
      base.b=texture2D(tDiffuse,uv-ca).b;
      if(uEnabled>0.5){
        vec3 b0=texture2D(tDiffuse,uv+vec2(px.x*2.0,0.0)).rgb;
        vec3 b1=texture2D(tDiffuse,uv-vec2(px.x*2.0,0.0)).rgb;
        vec3 b2=texture2D(tDiffuse,uv+vec2(0.0,px.y*2.0)).rgb;
        vec3 b3=texture2D(tDiffuse,uv-vec2(0.0,px.y*2.0)).rgb;
        vec3 blur=(b0+b1+b2+b3)*0.25;
        float threshold=max(luminance(blur)-0.62,0.0);
        base += blur * threshold * uBloom;
        float gray=luminance(base); base=mix(vec3(gray),base,uSaturation);
        base=(base-0.5)*uContrast+0.5; base*=uBrightness;
        float vign= smoothstep(0.82,0.22,length((uv-0.5)*vec2(1.0,0.86)));
        base*=mix(1.0,vign,uVignette);
        base+=(noise(gl_FragCoord.xy)-0.5)*uGrain*0.055;
      }
      float alpha=texture2D(tDiffuse,uv).a; gl_FragColor=vec4(max(base,vec3(0.0)),alpha);
      #include <colorspace_fragment>
    }
  `,
  depthTest: false, depthWrite: false, toneMapped: false
});
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
postScene.add(postQuad);
let postFX = { enabled: true, bloom: 0.12, vignette: 0.18, saturation: 1.04, contrast: 1.03, brightness: 1.0, chromatic: 0.0, grain: 0.0 };
let renderConfig = { width: 1920, height: 1080, samples: 4, transparent: false };
function syncPostFX(){
  postUniforms.uEnabled.value = postFX.enabled ? 1 : 0;
  postUniforms.uBloom.value = postFX.bloom;
  postUniforms.uVignette.value = postFX.vignette;
  postUniforms.uSaturation.value = postFX.saturation;
  postUniforms.uContrast.value = postFX.contrast;
  postUniforms.uBrightness.value = postFX.brightness;
  postUniforms.uChromatic.value = postFX.chromatic;
  postUniforms.uGrain.value = postFX.grain;
}
function renderFrame(time=0){
  postUniforms.uTime.value = time * 0.001;
  renderer.setRenderTarget(postTarget);
  renderer.clear();
  renderer.render(scene,camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene,postCamera);
}
renderer.domElement.className = 'nexus-canvas';
renderer.domElement.setAttribute('aria-label', 'Interactive 3D viewport');
viewport.prepend(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.75;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.8;
controls.minDistance = 1.5;
controls.maxDistance = 150;

const ambientLight = new THREE.HemisphereLight(0xc8d8ff, 0x34303d, 1.8);
scene.add(ambientLight);
const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
keyLight.position.set(5, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -12;
keyLight.shadow.camera.right = 12;
keyLight.shadow.camera.top = 12;
keyLight.shadow.camera.bottom = -12;
keyLight.shadow.bias = -0.00025;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x829cff, 0.8);
fillLight.position.set(-6, 3, -5);
scene.add(fillLight);
const spotLight = new THREE.SpotLight(0xffe2b8, 0.0, 35, Math.PI / 5, 0.35, 1.5);
spotLight.position.set(2, 8, 3);
spotLight.target.position.set(0, 0, 0);
spotLight.castShadow = true;
spotLight.shadow.mapSize.set(512, 512);
scene.add(spotLight, spotLight.target);
const pointLight = new THREE.PointLight(0x9cb8ff, 0.0, 30, 2);
pointLight.position.set(-4, 3, 2);
scene.add(pointLight);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x202431, roughness: 0.92, metalness: 0.02 }));
floor.name = 'Studio Ground';
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.035;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(20, 20, 0x7888ad, 0x39445b);
scene.add(grid);
const axes = new THREE.AxesHelper(3);
scene.add(axes);
const world = new THREE.Group();
world.name = 'NEXUS_OBJECTS';
scene.add(world);
const selectionBox = new THREE.Box3Helper(new THREE.Box3(), 0xffc857);
selectionBox.visible = false;
scene.add(selectionBox);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const plane = new THREE.Plane();
const dragPoint = new THREE.Vector3();
const dragOffset = new THREE.Vector3();
const dragStart = new THREE.Vector3();
let selected = null;
let activeTool = 'select';
let axisConstraint = null;
let dragging = false;
let undoStack = [];
let redoStack = [];
let historyLock = false;
const loader = new GLTFLoader();
const objects = new Map();

const defaultSceneSettings = { background: '#171b25', ambient: 1.8, key: 2.6, fill: 0.8, spot: 0, point: 0, exposure: 1.1, fov: 50, shadows: true, quality: 'balanced', environment: 'studio', environmentIntensity: 0.75, showEnvironment: false, sunAzimuth: 42, sunElevation: 48, keyColor: '#ffffff', fillColor: '#829cff' };
let worldBackgroundColor = defaultSceneSettings.background;
let environmentPreset = 'studio';
let environmentTexture = null;
let showEnvironmentBackground = false;
let environmentIntensity = 0.75;
let sunAzimuth = 42;
let sunElevation = 48;

const environmentPalettes = {
  studio: { top: '#172238', horizon: '#8292ad', ground: '#252b39', lights: ['#ffffff', '#dce8ff', '#fff0d4'] },
  sunset: { top: '#392b55', horizon: '#ff9a68', ground: '#382d3c', lights: ['#ffd0a0', '#ffb06e', '#fff0d5'] },
  overcast: { top: '#65717d', horizon: '#aeb9c1', ground: '#59616b', lights: ['#ffffff', '#e7f1ff', '#d9e3ec'] },
  night: { top: '#080f25', horizon: '#263b64', ground: '#10182b', lights: ['#9dbbff', '#d5e2ff', '#718bd4'] },
  warm: { top: '#4c3b31', horizon: '#d6a77b', ground: '#46352c', lights: ['#fff0d8', '#ffd4a3', '#f7bd86'] }
};
function makeEnvironmentTexture(preset = 'studio') {
  const palette = environmentPalettes[preset] || environmentPalettes.studio;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, palette.top);
  gradient.addColorStop(0.48, palette.horizon);
  gradient.addColorStop(1, palette.ground);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const panels = [0.18, 0.5, 0.82];
  panels.forEach((fraction, index) => {
    const x = canvas.width * fraction;
    const glow = ctx.createRadialGradient(x, 210, 8, x, 210, 190);
    glow.addColorStop(0, palette.lights[index] + 'cc');
    glow.addColorStop(0.28, palette.lights[index] + '55');
    glow.addColorStop(1, palette.lights[index] + '00');
    ctx.fillStyle = glow; ctx.fillRect(x - 190, 20, 380, 380);
    ctx.fillStyle = palette.lights[index] + 'aa';
    ctx.fillRect(x - 52, 92 + (index % 2) * 28, 104, 8);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
function updateEnvironment(preset = environmentPreset) {
  environmentPreset = environmentPalettes[preset] ? preset : 'studio';
  const previous = environmentTexture;
  environmentTexture = makeEnvironmentTexture(environmentPreset);
  scene.environment = environmentTexture;
  scene.environmentIntensity = environmentIntensity;
  scene.background = showEnvironmentBackground ? environmentTexture : new THREE.Color(worldBackgroundColor);
  if (previous) previous.dispose();
}
function updateSunPosition() {
  const azimuth = THREE.MathUtils.degToRad(sunAzimuth);
  const elevation = THREE.MathUtils.degToRad(sunElevation);
  const radius = 12;
  keyLight.position.set(Math.cos(elevation) * Math.cos(azimuth) * radius, Math.sin(elevation) * radius, Math.cos(elevation) * Math.sin(azimuth) * radius);
  keyLight.target.position.set(0, 0, 0);
}
updateEnvironment('studio');
updateSunPosition();
function getSceneSettings() {
  return {
    background: worldBackgroundColor,
    ambient: ambientLight.intensity,
    key: keyLight.intensity,
    fill: fillLight.intensity,
    spot: spotLight.intensity,
    point: pointLight.intensity,
    exposure: renderer.toneMappingExposure,
    fov: camera.fov,
    shadows: renderer.shadowMap.enabled,
    quality: activeQuality,
    environment: environmentPreset,
    environmentIntensity,
    showEnvironment: showEnvironmentBackground,
    sunAzimuth,
    sunElevation,
    keyColor: `#${keyLight.color.getHexString()}`,
    fillColor: `#${fillLight.color.getHexString()}`,
    fx: { ...postFX },
    render: { ...renderConfig }
  };
}
function setSceneSettings(values = {}) {
  const clamp = (value, min, max, fallback) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  if (values.background) {
    worldBackgroundColor = values.background;
    if (!showEnvironmentBackground) scene.background = new THREE.Color(worldBackgroundColor);
  }
  if (values.ambient !== undefined) ambientLight.intensity = clamp(values.ambient, 0, 5, ambientLight.intensity);
  if (values.key !== undefined) keyLight.intensity = clamp(values.key, 0, 8, keyLight.intensity);
  if (values.fill !== undefined) fillLight.intensity = clamp(values.fill, 0, 5, fillLight.intensity);
  if (values.spot !== undefined) spotLight.intensity = clamp(values.spot, 0, 12, spotLight.intensity);
  if (values.point !== undefined) pointLight.intensity = clamp(values.point, 0, 10, pointLight.intensity);
  if (values.keyColor) keyLight.color.set(values.keyColor);
  if (values.fillColor) fillLight.color.set(values.fillColor);
  if (values.sunAzimuth !== undefined) sunAzimuth = clamp(values.sunAzimuth, 0, 360, sunAzimuth);
  if (values.sunElevation !== undefined) sunElevation = clamp(values.sunElevation, 5, 85, sunElevation);
  if (values.sunAzimuth !== undefined || values.sunElevation !== undefined) updateSunPosition();
  if (values.environment !== undefined && environmentPalettes[values.environment]) updateEnvironment(values.environment);
  if (values.environmentIntensity !== undefined) {
    environmentIntensity = clamp(values.environmentIntensity, 0, 3, environmentIntensity);
    scene.environmentIntensity = environmentIntensity;
  }
  if (values.showEnvironment !== undefined) {
    showEnvironmentBackground = !!values.showEnvironment;
    scene.background = showEnvironmentBackground ? environmentTexture : new THREE.Color(worldBackgroundColor);
  }
  if (values.shadows !== undefined) renderer.shadowMap.enabled = !!values.shadows;
  if (values.quality !== undefined) {
    activeQuality = ['performance', 'balanced', 'high'].includes(values.quality) ? values.quality : 'balanced';
    const ratios = { performance: 0.85, balanced: 1.25, high: 1.75 };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratios[activeQuality] || 1.25));
    resize();
    const shadowSize = activeQuality === 'high' ? 2048 : activeQuality === 'performance' ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.map?.dispose();
  }
  if (values.exposure !== undefined) renderer.toneMappingExposure = clamp(values.exposure, 0.1, 3, renderer.toneMappingExposure);
  if (values.fov !== undefined) { camera.fov = clamp(values.fov, 20, 100, camera.fov); camera.updateProjectionMatrix(); }
  if (values.fx && typeof values.fx === 'object') {
    const fx = values.fx;
    postFX = {
      enabled: fx.enabled === undefined ? postFX.enabled : !!fx.enabled,
      bloom: clamp(fx.bloom, 0, 1.5, postFX.bloom),
      vignette: clamp(fx.vignette, 0, 1, postFX.vignette),
      saturation: clamp(fx.saturation, 0, 2, postFX.saturation),
      contrast: clamp(fx.contrast, 0.5, 1.8, postFX.contrast),
      brightness: clamp(fx.brightness, 0.5, 1.8, postFX.brightness),
      chromatic: clamp(fx.chromatic, 0, 1, postFX.chromatic),
      grain: clamp(fx.grain, 0, 1, postFX.grain)
    };
    syncPostFX();
  }
  if (values.render && typeof values.render === 'object') {
    const maxTexture = renderer.capabilities.maxTextureSize || 4096;
    const maxPixels = 8294400;
    let width = clamp(values.render.width, 320, Math.min(4096, maxTexture), renderConfig.width);
    let height = clamp(values.render.height, 180, Math.min(4096, maxTexture), renderConfig.height);
    if (width * height > maxPixels) { const factor = Math.sqrt(maxPixels / (width * height)); width = Math.floor(width * factor); height = Math.floor(height * factor); }
    renderConfig = { width: Math.max(320, width), height: Math.max(180, height), samples: [0,2,4,8].includes(Number(values.render.samples)) ? Number(values.render.samples) : 4, transparent: !!values.render.transparent };
  }
  window.dispatchEvent(new CustomEvent('nexus:scenesettings', { detail: getSceneSettings() }));
  return getSceneSettings();
}

function resize() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  const drawingSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  postTarget.setSize(Math.max(1, Math.floor(drawingSize.x)), Math.max(1, Math.floor(drawingSize.y)));
  postUniforms.uResolution.value.copy(drawingSize);
}
if (window.ResizeObserver) new ResizeObserver(resize).observe(viewport);
else window.addEventListener('resize', resize);

function meshMaterial(color = 0x8170e8) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.08, clearcoat: 0.08, clearcoatRoughness: 0.28 });
}
function makeGeometry(type) {
  switch (String(type).toLowerCase()) {
    case 'sphere': case 'uv sphere': return new THREE.SphereGeometry(1, 32, 20);
    case 'cylinder': return new THREE.CylinderGeometry(1, 1, 2, 32);
    case 'cone': return new THREE.ConeGeometry(1, 2, 32);
    case 'torus': return new THREE.TorusGeometry(1, 0.32, 16, 48);
    case 'plane': return new THREE.PlaneGeometry(2, 2);
    case 'icosphere': case 'ico sphere': return new THREE.IcosahedronGeometry(1, 2);
    case 'cube': case 'box': default: return new THREE.BoxGeometry(2, 2, 2);
  }
}
function disposeObject(object) {
  if (!object) return;
  object.traverse(node => {
    if (node.geometry) node.geometry.dispose();
    if (node.material) {
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => {
        if (!material) return;
        for (const value of Object.values(material)) {
          if (value && value.isTexture) value.dispose();
        }
        material.dispose();
      });
    }
  });
  if (object.userData?.nexusModifierBase?.dispose) object.userData.nexusModifierBase.dispose();
  object.parent?.remove(object);
}
function rootOf(object) {
  let current = object;
  while (current && current.parent !== world) current = current.parent;
  return current && current.parent === world ? current : null;
}
function setSelected(object) {
  selected = object || null;
  selectionBox.visible = !!selected;
  if (selected) selectionBox.box.setFromObject(selected);
  window.dispatchEvent(new CustomEvent('nexus:selection', {
    detail: selected ? { id: selected.userData.nexusId, name: selected.name } : null
  }));
  if (typeof editMode !== 'undefined' && editMode) refreshEditOverlay();
}
function addPrimitive(type, id, name) {
  const mesh = new THREE.Mesh(makeGeometry(type), meshMaterial());
  mesh.name = name || `${type} ${objects.size + 1}`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.y = ['plane'].includes(String(type).toLowerCase()) ? 0.02 : 1;
  if (String(type).toLowerCase() === 'plane') mesh.rotation.x = -Math.PI / 2;
  mesh.userData.nexusId = id || `obj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  mesh.userData.nexusType = String(type).toUpperCase();
  pushHistory();
  world.add(mesh);
  objects.set(mesh.userData.nexusId, mesh);
  selectById(mesh.userData.nexusId);
  return mesh;
}
function addImported(root, id, name) {
  root.name = name || root.name || 'Imported Model';
  root.userData.nexusId = id || `model_${Date.now()}`;
  root.userData.nexusType = 'GLTF';
  root.traverse(node => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material) node.material.side = THREE.DoubleSide;
    }
  });
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);
  const max = Math.max(size.x, size.y, size.z) || 1;
  if (max > 4) root.scale.setScalar(4 / max);
  pushHistory();
  world.add(root);
  objects.set(root.userData.nexusId, root);
  selectById(root.userData.nexusId);
  return root;
}
function loadModel(name, buffer, id) {
  return new Promise((resolve, reject) => {
    const payload = name.toLowerCase().endsWith('.gltf')
      ? new TextDecoder().decode(buffer) : buffer;
    loader.parse(payload, '', gltf => {
      const root = addImported(gltf.scene, id, name);
      resolve(root);
    }, reject);
  });
}
function selectById(id) {
  const object = objects.get(id) || null;
  setSelected(object);
  return object;
}
function selectAt(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(world.children, true);
  setSelected(hits.length ? rootOf(hits[0].object) : null);
  return selected;
}
function setTool(tool) {
  activeTool = tool;
  controls.enabled = tool === 'select' || tool === 'camera' || tool === 'add';
  renderer.domElement.style.cursor = tool === 'select' ? 'default' : 'crosshair';
}
function cloneForHistory(source) {
  const clone = source.clone(true);
  if (source.userData?.nexusModifierBase?.isBufferGeometry) clone.userData.nexusModifierBase = source.userData.nexusModifierBase.clone();
  if (Array.isArray(source.userData?.nexusModifiers)) clone.userData.nexusModifiers = JSON.parse(JSON.stringify(source.userData.nexusModifiers));
  clone.traverse(node => {
    if (node.geometry) node.geometry = node.geometry.clone();
    if (node.material) node.material = Array.isArray(node.material)
      ? node.material.map(material => material.clone()) : node.material.clone();
  });
  return clone;
}
function snapshot() {
  return [...objects.values()].map(cloneForHistory);
}
function pushHistory() {
  if (historyLock) return;
  undoStack.push(snapshot());
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
}
function restore(items) {
  historyLock = true;
  for (const o of objects.values()) disposeObject(o);
  objects.clear();
  for (const saved of items) {
    const o = cloneForHistory(saved);
    world.add(o);
    objects.set(o.userData.nexusId, o);
  }
  setSelected(null);
  historyLock = false;
}
function undo() {
  if (!undoStack.length) return false;
  redoStack.push(snapshot());
  restore(undoStack.pop());
  return true;
}
function redo() {
  if (!redoStack.length) return false;
  undoStack.push(snapshot());
  restore(redoStack.pop());
  return true;
}
function deleteSelected() {
  if (!selected || selected.userData.nexusLocked) return false;
  pushHistory();
  objects.delete(selected.userData.nexusId);
  disposeObject(selected);
  setSelected(null);
  return true;
}
function duplicateSelected() {
  if (!selected || selected.userData.nexusLocked) return null;
  pushHistory();
  const clone = cloneForHistory(selected);
  clone.userData = { ...clone.userData, nexusId: `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` };
  clone.name = `${selected.name} Copy`;
  clone.position.x += 1;
  world.add(clone); objects.set(clone.userData.nexusId, clone);
  setSelected(clone); return clone;
}
function setTransform(id, key, values) {
  const o = objects.get(id); if (!o || o.userData.nexusLocked) return false;
  const v = values.map(Number);
  pushHistory();
  if (key === 'position') o.position.set(...v);
  else if (key === 'rotation') o.rotation.set(...v);
  else if (key === 'scale') o.scale.set(...v);
  return true;
}
function setObjectVisibility(id, visible) {
  const o = objects.get(id); if (!o) return false;
  o.visible = !!visible;
  o.userData.nexusVisible = o.visible;
  if (!o.visible && selected === o) setSelected(null);
  return o.visible;
}
function setObjectLocked(id, locked) {
  const o = objects.get(id); if (!o) return false;
  o.userData.nexusLocked = !!locked;
  return o.userData.nexusLocked;
}
function getObjectState(id) {
  const o = objects.get(id); if (!o) return null;
  return { visible: o.visible !== false, locked: !!o.userData.nexusLocked };
}
function getTransform(id) {
  const o = objects.get(id); if (!o) return null;
  return { position: o.position.toArray(), rotation: [o.rotation.x, o.rotation.y, o.rotation.z], scale: o.scale.toArray() };
}
function applyAnimatedTransform(id, transform) {
  const o = objects.get(id);
  if (!o || !transform) return false;
  if (Array.isArray(transform.position)) o.position.fromArray(transform.position);
  if (Array.isArray(transform.rotation)) o.rotation.set(...transform.rotation);
  if (Array.isArray(transform.scale)) o.scale.fromArray(transform.scale);
  if (selected === o) selectionBox.box.setFromObject(o);
  return true;
}
function frameSelected() {
  if (!selected) return;
  const box = new THREE.Box3().setFromObject(selected);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const distance = Math.max(size.x, size.y, size.z, 2) * 2.5;
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(distance, distance * 0.75, distance));
  controls.update();
}
function setView(view) {
  const target = controls.target;
  if (view === 'front') camera.position.set(target.x, target.y + 1, target.z + 12);
  else if (view === 'right') camera.position.set(target.x + 12, target.y + 1, target.z);
  else if (view === 'top') camera.position.set(target.x, target.y + 14, target.z + 0.001);
  else camera.position.set(target.x + 7, target.y + 6, target.z + 9);
  controls.update();
}

function pointerToPlane(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.ray.intersectPlane(plane, dragPoint) ? dragPoint.clone() : null;
}
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  if (editMode && selected?.isMesh && !selected.userData.nexusLocked) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(selected, false)[0];
    if (hit) {
      const p = selected.geometry.getAttribute('position');
      if (selectionMode === 'face') { selectedFace = hit.faceIndex ?? null; selectedVertex = null; selectedEdge = null; }
      else if (selectionMode === 'vertex') {
        let best = Infinity; selectedVertex = null; selectedFace = null; selectedEdge = null;
        for (let i=0;i<p.count;i++) {
          const v = new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(selected.matrixWorld);
          const d = v.distanceTo(hit.point);
          if (d < best) { best=d; selectedVertex=i; }
        }
      } else {
        selectedFace = hit.faceIndex ?? null; selectedVertex = null; selectedEdge = null;
        if (selectedFace !== null) {
          const base = selectedFace * 3;
          const verts = [0,1,2].map(i => new THREE.Vector3().fromBufferAttribute(p, base+i));
          const localHit = selected.worldToLocal(hit.point.clone());
          const distToSegment = (point,a,b) => { const ab=b.clone().sub(a); const t=THREE.MathUtils.clamp(point.clone().sub(a).dot(ab)/(ab.lengthSq()||1),0,1); return point.distanceTo(a.addScaledVector(ab,t)); };
          const pairs = [[0,1],[1,2],[2,0]]; let nearest = Infinity;
          for (const pair of pairs) { const d=distToSegment(localHit,verts[pair[0]],verts[pair[1]]); if (d<nearest) { nearest=d; selectedEdge=[verts[pair[0]],verts[pair[1]]]; } }
        }
      }
      refreshEditOverlay();
      if (selectionMode === 'vertex' && selectedVertex !== null) {
        const vertexWorld = new THREE.Vector3().fromBufferAttribute(p, selectedVertex).applyMatrix4(selected.matrixWorld);
        plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), vertexWorld);
        const point = pointerToPlane(event);
        if (point) { pushHistory(); dragOffset.copy(vertexWorld).sub(point); dragging = true; renderer.domElement.setPointerCapture(event.pointerId); }
      }
      window.dispatchEvent(new CustomEvent('nexus:editselection', { detail: { mode: selectionMode, face: selectedFace, vertex: selectedVertex } }));
    }
    return;
  }
  const hit = selectAt(event.clientX, event.clientY);
  if (!hit || hit.userData.nexusLocked || activeTool === 'select' || activeTool === 'camera') return;
  pushHistory();
  if (activeTool === 'rotate' || activeTool === 'scale') {
    renderer.domElement.setPointerCapture(event.pointerId);
    dragging = true; dragStart.copy(hit.position);
    return;
  }
  if (activeTool === 'move') {
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), hit.position);
    const point = pointerToPlane(event);
    if (!point) return;
    dragOffset.copy(hit.position).sub(point);
    renderer.domElement.setPointerCapture(event.pointerId);
    dragging = true;
  }
});
renderer.domElement.addEventListener('pointermove', event => {
  if (!dragging || !selected) return;
  const point = pointerToPlane(event); if (!point) return;
  if (editMode && selectionMode === 'vertex' && selectedVertex !== null && selected.isMesh) {
    const worldPoint = point.clone().add(dragOffset);
    const localPoint = selected.worldToLocal(worldPoint);
    const attribute = selected.geometry.getAttribute('position');
    attribute.setXYZ(selectedVertex, localPoint.x, localPoint.y, localPoint.z);
    attribute.needsUpdate = true;
    selected.geometry.computeVertexNormals();
    selected.geometry.computeBoundingBox(); selected.geometry.computeBoundingSphere();
    refreshEditOverlay();
    window.dispatchEvent(new CustomEvent('nexus:transform', { detail: { id: selected.userData.nexusId } }));
    return;
  }
  if (activeTool === 'move') {
    const next = point.clone().add(dragOffset);
    if (snapEnabled) { next.x = Math.round(next.x / snapStep) * snapStep; next.y = Math.round(next.y / snapStep) * snapStep; next.z = Math.round(next.z / snapStep) * snapStep; }
    if (axisConstraint === 'x') { next.y = selected.position.y; next.z = selected.position.z; }
    if (axisConstraint === 'y') { next.x = selected.position.x; next.z = selected.position.z; }
    if (axisConstraint === 'z') { next.x = selected.position.x; next.y = selected.position.y; }
    selected.position.copy(next);
  } else if (activeTool === 'rotate') selected.rotation.y += (event.movementX || 0) * 0.012;
  else if (activeTool === 'scale') {
    const factor = Math.max(0.05, 1 + (-(event.movementY || 0)) * 0.01);
    selected.scale.multiplyScalar(factor);
  }
  window.dispatchEvent(new CustomEvent('nexus:transform', { detail: { id: selected.userData.nexusId } }));
});
function endDrag() { dragging = false; }
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);

window.addEventListener('keydown', event => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const key = event.key.toLowerCase();
  if (key === 'g') setTool('move');
  else if (key === 'r') setTool('rotate');
  else if (key === 's') setTool('scale');
  else if (key === 'x' || key === 'y' || key === 'z') axisConstraint = key;
  else if (key === 'escape') { axisConstraint = null; setTool('select'); }
  else if (key === 'delete' || key === 'backspace') { if (deleteSelected()) window.dispatchEvent(new Event('nexus:scenechange')); }
  else if (key === 'd' && (event.ctrlKey || event.metaKey)) { duplicateSelected(); window.dispatchEvent(new Event('nexus:scenechange')); }
  else if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); undo(); window.dispatchEvent(new Event('nexus:scenechange')); }
  else if ((event.ctrlKey || event.metaKey) && key === 'y') { event.preventDefault(); redo(); window.dispatchEvent(new Event('nexus:scenechange')); }
});

document.getElementById('viewportGrid')?.addEventListener('click', () => { grid.visible = !grid.visible; });
document.getElementById('viewPerspective')?.addEventListener('click', () => setView('perspective'));
document.getElementById('viewCamera')?.addEventListener('click', () => setView('front'));

let editMode = false;
let selectionMode = 'vertex';
let editOverlay = null;
let selectedFace = null;
let selectedVertex = null;
let selectedEdge = null;
let snapEnabled = false;
const snapStep = 0.25;
function clearEditOverlay() {
  if (editOverlay) {
    scene.remove(editOverlay);
    editOverlay.traverse(node => {
      node.geometry?.dispose();
      if (node.material) Array.isArray(node.material) ? node.material.forEach(m => m.dispose()) : node.material.dispose();
    });
    editOverlay = null;
  }
}
function editableMesh() {
  return selected?.isMesh ? selected : null;
}
function refreshEditOverlay() {
  clearEditOverlay();
  const mesh = editableMesh();
  if (!editMode || !mesh) return;
  editOverlay = new THREE.Group();
  editOverlay.name = 'NEXUS_EDIT_OVERLAY';
  const source = mesh.geometry;
  const position = source.getAttribute('position');
  if (!position) return;
  const points = new THREE.Points(source.clone(), new THREE.PointsMaterial({ color: 0xffd66b, size: 7, sizeAttenuation: false }));
  points.name = 'EditVertices';
  points.renderOrder = 5;
  editOverlay.add(points);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(source, 1), new THREE.LineBasicMaterial({ color: 0x8ba7d9, transparent: true, opacity: .85 }));
  edges.name = 'EditEdges';
  edges.renderOrder = 4;
  editOverlay.add(edges);
  if (selectedVertex !== null && selectedVertex < position.count) {
    const vertex = new THREE.Vector3().fromBufferAttribute(position, selectedVertex);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff4f75, depthTest: false }));
    marker.position.copy(vertex); marker.renderOrder = 8; editOverlay.add(marker);
  }
  if (selectedEdge && selectedEdge.length === 2) {
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(selectedEdge);
    const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0xff4f75, linewidth: 3, depthTest: false }));
    line.renderOrder = 8; editOverlay.add(line);
  }
  if (selectionMode === 'face' && selectedFace !== null && position.count >= (selectedFace + 1) * 3) {
    const start = selectedFace * 3;
    const tri = new THREE.BufferGeometry();
    const coords = [];
    for (let i = 0; i < 3; i++) coords.push(position.getX(start+i), position.getY(start+i), position.getZ(start+i));
    tri.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    tri.computeVertexNormals();
    const face = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .45, side: THREE.DoubleSide, depthTest: false }));
    face.renderOrder = 6;
    editOverlay.add(face);
  }
  mesh.updateMatrixWorld(true);
  editOverlay.position.copy(mesh.position);
  editOverlay.rotation.copy(mesh.rotation);
  editOverlay.scale.copy(mesh.scale);
  scene.add(editOverlay);
}
function setEditMode(enabled) {
  editMode = !!enabled;
  selectedFace = null;
  selectedVertex = null;
  selectedEdge = null;
  controls.enabled = !editMode && (activeTool === 'select' || activeTool === 'camera' || activeTool === 'add');
  refreshEditOverlay();
  window.dispatchEvent(new CustomEvent('nexus:mode', { detail: { editMode, selectionMode } }));
  return editMode;
}
function setSelectionMode(mode) {
  if (!['vertex','edge','face'].includes(mode)) return selectionMode;
  selectionMode = mode;
  selectedFace = null;
  selectedVertex = null;
  selectedEdge = null;
  refreshEditOverlay();
  window.dispatchEvent(new CustomEvent('nexus:editselection', { detail: { mode } }));
  return selectionMode;
}
function extrudeSelectedFace(distance = 0.5) {
  const mesh = editableMesh();
  if (!editMode || selectionMode !== 'face' || !mesh || selectedFace === null) return false;
  let geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = geometry.getAttribute('position');
  const start = selectedFace * 3;
  if (start + 2 >= pos.count) { geometry.dispose(); return false; }
  const a = new THREE.Vector3().fromBufferAttribute(pos, start);
  const b = new THREE.Vector3().fromBufferAttribute(pos, start + 1);
  const c = new THREE.Vector3().fromBufferAttribute(pos, start + 2);
  const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  if (normal.lengthSq() < 0.000001) { geometry.dispose(); return false; }
  const top = [a.clone().addScaledVector(normal, distance), b.clone().addScaledVector(normal, distance), c.clone().addScaledVector(normal, distance)];
  const data = Array.from(pos.array);
  geometry.dispose();
  const addTri = (p1,p2,p3) => data.push(...p1.toArray(), ...p2.toArray(), ...p3.toArray());
  // New cap and three connecting side quads; the original face remains as the extrusion base.
  addTri(top[0], top[1], top[2]);
  addTri(a, b, top[1]); addTri(a, top[1], top[0]);
  addTri(b, c, top[2]); addTri(b, top[2], top[1]);
  addTri(c, a, top[0]); addTri(c, top[0], top[2]);
  const next = new THREE.BufferGeometry();
  next.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
  next.computeVertexNormals();
  next.computeBoundingBox(); next.computeBoundingSphere();
  mesh.geometry.dispose(); mesh.geometry = next;
  selectedFace = Math.floor((pos.count / 3)) + 0;
  refreshEditOverlay();
  window.dispatchEvent(new CustomEvent('nexus:transform', { detail: { id: mesh.userData.nexusId } }));
  window.dispatchEvent(new Event('nexus:scenechange'));
  return true;
}

function replaceGeometry(mesh, positions) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  refreshEditOverlay();
  window.dispatchEvent(new CustomEvent('nexus:transform', { detail: { id: mesh.userData.nexusId } }));
  window.dispatchEvent(new Event('nexus:scenechange'));
}
function subdivideSelectedMesh() {
  const mesh = editableMesh();
  if (!editMode || !mesh) return false;
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = source.getAttribute('position');
  if (!pos || pos.count < 3 || pos.count % 3 !== 0 || pos.count * 4 > 120000) { source.dispose(); return false; }
  pushHistory();
  const out = [];
  const add = (a,b,c) => out.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let i=0;i<pos.count;i+=3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos,i);
    const b = new THREE.Vector3().fromBufferAttribute(pos,i+1);
    const c = new THREE.Vector3().fromBufferAttribute(pos,i+2);
    const ab = a.clone().add(b).multiplyScalar(.5);
    const bc = b.clone().add(c).multiplyScalar(.5);
    const ca = c.clone().add(a).multiplyScalar(.5);
    add(a,ab,ca); add(ab,b,bc); add(ca,bc,c); add(ab,bc,ca);
  }
  source.dispose();
  replaceGeometry(mesh,out);
  selectedFace = selectedVertex = null; selectedEdge = null;
  return true;
}
function insetSelectedFace(amount = .22) {
  const mesh = editableMesh();
  if (!editMode || selectionMode !== 'face' || !mesh || selectedFace === null) return false;
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = source.getAttribute('position');
  const start = selectedFace * 3;
  if (!pos || start + 2 >= pos.count) { source.dispose(); return false; }
  pushHistory();
  const out = Array.from(pos.array.slice(0,start*3));
  const a = new THREE.Vector3().fromBufferAttribute(pos,start);
  const b = new THREE.Vector3().fromBufferAttribute(pos,start+1);
  const c = new THREE.Vector3().fromBufferAttribute(pos,start+2);
  const center = a.clone().add(b).add(c).multiplyScalar(1/3);
  const inner = [a,b,c].map(v => v.clone().lerp(center,THREE.MathUtils.clamp(amount,.05,.8)));
  const add = (p1,p2,p3) => out.push(...p1.toArray(),...p2.toArray(),...p3.toArray());
  add(a,b,inner[1]); add(a,inner[1],inner[0]);
  add(b,c,inner[2]); add(b,inner[2],inner[1]);
  add(c,a,inner[0]); add(c,inner[0],inner[2]);
  add(inner[0],inner[1],inner[2]);
  const after = pos.count - (start+3);
  for (let i=start+3;i<pos.count;i++) out.push(pos.getX(i),pos.getY(i),pos.getZ(i));
  source.dispose();
  replaceGeometry(mesh,out);
  selectedFace = Math.floor(start/3) + 6;
  return true;
}
function mirrorSelectedMesh(axis='x') {
  const mesh = editableMesh();
  if (!editMode || !mesh) return false;
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const pos = source.getAttribute('position');
  if (!pos || pos.count * 2 > 120000) { source.dispose(); return false; }
  pushHistory();
  const out = Array.from(pos.array);
  const coord = axis === 'y' ? 1 : axis === 'z' ? 2 : 0;
  for (let i=0;i<pos.count;i+=3) {
    const verts = [0,1,2].map(j => new THREE.Vector3().fromBufferAttribute(pos,i+j));
    verts.forEach(v => { if (coord===0) v.x=-v.x; else if (coord===1) v.y=-v.y; else v.z=-v.z; });
    // Reverse winding so mirrored faces keep outward-facing normals.
    out.push(...verts[0].toArray(),...verts[2].toArray(),...verts[1].toArray());
  }
  source.dispose();
  replaceGeometry(mesh,out);
  return true;
}
function setShading(mode='smooth') {
  const mesh = editableMesh();
  if (!mesh) return false;
  pushHistory();
  if (mode === 'flat') mesh.geometry.computeVertexNormals();
  else mesh.geometry.computeVertexNormals();
  const material = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  material.forEach(m => { if (m) { m.flatShading = mode === 'flat'; m.needsUpdate = true; } });
  return true;
}
function setSnap(enabled) { snapEnabled = !!enabled; return snapEnabled; }

function applySelectedTransform() {
  if (!selected?.isMesh || selected.userData.nexusLocked) return false;
  pushHistory();
  selected.updateMatrix();
  selected.geometry.applyMatrix4(selected.matrix);
  selected.position.set(0,0,0);
  selected.rotation.set(0,0,0);
  selected.scale.set(1,1,1);
  selected.geometry.computeVertexNormals();
  selected.geometry.computeBoundingBox();
  selected.geometry.computeBoundingSphere();
  selected.updateMatrixWorld(true);
  window.dispatchEvent(new CustomEvent('nexus:transform', { detail: { id: selected.userData.nexusId } }));
  return true;
}
function setSelectedMaterial(values) {
  const mesh = editableMesh();
  if (!mesh || mesh.userData.nexusLocked) return false;
  const apply = material => {
    if (!material?.color) return;
    if (values.color) material.color.set(values.color);
    if (values.roughness !== undefined) material.roughness = Number(values.roughness);
    if (values.metalness !== undefined) material.metalness = Number(values.metalness);
    if (values.clearcoat !== undefined && 'clearcoat' in material) material.clearcoat = THREE.MathUtils.clamp(Number(values.clearcoat), 0, 1);
    if (values.clearcoatRoughness !== undefined && 'clearcoatRoughness' in material) material.clearcoatRoughness = THREE.MathUtils.clamp(Number(values.clearcoatRoughness), 0, 1);
    material.needsUpdate = true;
  };
  Array.isArray(mesh.material) ? mesh.material.forEach(apply) : apply(mesh.material);
  window.dispatchEvent(new CustomEvent('nexus:material', { detail: { id: mesh.userData.nexusId } }));
  return true;
}
const textureChannels = {
  color: 'map', normal: 'normalMap', roughness: 'roughnessMap', metalness: 'metalnessMap', ao: 'aoMap'
};
function applyTextureSource(mesh, channel, dataUrl) {
  const property = textureChannels[channel];
  if (!mesh || !property || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return Promise.reject(new Error('Unsupported texture data'));
  mesh.userData.nexusTextureSources ||= {};
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(dataUrl, texture => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = channel === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      materials.forEach(material => {
        if (!material) return;
        if (material[property]) material[property].dispose();
        material[property] = texture.clone();
        material[property].needsUpdate = true;
        if (channel === 'ao' && mesh.geometry?.getAttribute('uv') && !mesh.geometry.getAttribute('uv2')) {
          mesh.geometry.setAttribute('uv2', mesh.geometry.getAttribute('uv').clone());
        }
        material.needsUpdate = true;
      });
      texture.dispose();
      mesh.userData.nexusTextureSources[channel] = dataUrl;
      window.dispatchEvent(new CustomEvent('nexus:material', { detail: { id: mesh.userData.nexusId, channel } }));
      resolve(true);
    }, undefined, reject);
  });
}
function setSelectedTexture(channel, dataUrl) {
  const mesh = editableMesh();
  if (!mesh || mesh.userData.nexusLocked) return Promise.reject(new Error('Select an editable mesh first'));
  return applyTextureSource(mesh, channel, dataUrl);
}
function clearSelectedTexture(channel) {
  const mesh = editableMesh();
  const property = textureChannels[channel];
  if (!mesh || !property || mesh.userData.nexusLocked) return false;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  materials.forEach(material => { if (material?.[property]) { material[property].dispose(); material[property] = null; material.needsUpdate = true; } });
  if (mesh.userData.nexusTextureSources) delete mesh.userData.nexusTextureSources[channel];
  window.dispatchEvent(new CustomEvent('nexus:material', { detail: { id: mesh.userData.nexusId, channel } }));
  return true;
}
function setTextureRepeat(x = 1, y = 1) {
  const mesh = editableMesh();
  if (!mesh || mesh.userData.nexusLocked) return false;
  const repeatX = THREE.MathUtils.clamp(Number(x) || 1, .1, 20);
  const repeatY = THREE.MathUtils.clamp(Number(y) || 1, .1, 20);
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  materials.forEach(material => Object.values(textureChannels).forEach(property => material?.[property]?.repeat.set(repeatX, repeatY)));
  mesh.userData.nexusTextureRepeat = [repeatX, repeatY];
  return true;
}
function getSelectedMaterial() {
  const mesh = editableMesh();
  const material = mesh && (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
  if (!material?.color) return null;
  const repeat = mesh.userData.nexusTextureRepeat || [1, 1];
  return { color: `#${material.color.getHexString()}`, roughness: material.roughness ?? .5, metalness: material.metalness ?? 0, clearcoat: material.clearcoat ?? 0, clearcoatRoughness: material.clearcoatRoughness ?? .25,
    textures: Object.fromEntries(Object.entries(textureChannels).map(([channel, property]) => [channel, !!material[property]])), repeat: [...repeat] };
}

// Phase 15: non-destructive modifier stack for supported mesh operations.
function clonePositionGeometry(source) {
  const sourceGeometry = source.index ? source.toNonIndexed() : source.clone();
  const position = sourceGeometry.getAttribute('position');
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(position.array), 3));
  sourceGeometry.dispose();
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
function geometryFromPositions(values) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
function subdivideGeometry(source, levels = 1) {
  let geometry = clonePositionGeometry(source);
  const count = Math.min(2, Math.max(1, Number(levels) || 1));
  for (let level = 0; level < count; level++) {
    const input = geometry.getAttribute('position').array;
    if (input.length / 3 > 60000) break;
    const output = [];
    const midpoint = (a, b) => [(a[0]+b[0])*.5, (a[1]+b[1])*.5, (a[2]+b[2])*.5];
    for (let i = 0; i + 8 < input.length; i += 9) {
      const a=[input[i],input[i+1],input[i+2]], b=[input[i+3],input[i+4],input[i+5]], c=[input[i+6],input[i+7],input[i+8]];
      const ab=midpoint(a,b), bc=midpoint(b,c), ca=midpoint(c,a);
      output.push(...a,...ab,...ca, ...ab,...b,...bc, ...ca,...bc,...c, ...ab,...bc,...ca);
    }
    geometry.dispose(); geometry = geometryFromPositions(output);
  }
  return geometry;
}
function mirrorGeometry(source, axis = 'x') {
  const base = clonePositionGeometry(source), input = base.getAttribute('position').array;
  const axisIndex = ({x:0,y:1,z:2})[axis] ?? 0; const output = Array.from(input);
  for (let i=0; i+8<input.length; i+=9) {
    const a=[input[i],input[i+1],input[i+2]], b=[input[i+3],input[i+4],input[i+5]], c=[input[i+6],input[i+7],input[i+8]];
    a[axisIndex]*=-1; b[axisIndex]*=-1; c[axisIndex]*=-1;
    // Reverse triangle winding on the mirrored half.
    output.push(...a,...c,...b);
  }
  base.dispose(); return geometryFromPositions(output);
}
function rebuildModifierStack(object) {
  if (!object?.isMesh) return false;
  const modifiers = object.userData.nexusModifiers || [];
  if (!object.userData.nexusModifierBase) object.userData.nexusModifierBase = clonePositionGeometry(object.geometry);
  let result = clonePositionGeometry(object.userData.nexusModifierBase);
  let wireframe = false;
  for (const modifier of modifiers) {
    if (!modifier.enabled) continue;
    let next = null;
    if (modifier.type === 'subdivision') next = subdivideGeometry(result, modifier.levels);
    else if (modifier.type === 'mirror') next = mirrorGeometry(result, modifier.axis || 'x');
    else if (modifier.type === 'smooth') { result.computeVertexNormals(); continue; }
    else if (modifier.type === 'wireframe') { wireframe = true; continue; }
    if (next) { result.dispose(); result = next; }
  }
  if (object.geometry) object.geometry.dispose();
  object.geometry = result;
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  materials.forEach(material => { if (material) { material.wireframe = wireframe; material.needsUpdate = true; } });
  return true;
}
function getModifiers(id = selected?.userData.nexusId) {
  const object = objects.get(id); return object ? JSON.parse(JSON.stringify(object.userData.nexusModifiers || [])) : [];
}
function addModifier(type, options = {}) {
  const object = selected;
  if (!object?.isMesh || object.userData.nexusLocked) return false;
  const allowed = ['subdivision','mirror','wireframe','smooth'];
  if (!allowed.includes(type)) return false;
  if (!object.userData.nexusModifierBase) object.userData.nexusModifierBase = clonePositionGeometry(object.geometry);
  object.userData.nexusModifiers ||= [];
  if (type === 'mirror' && object.userData.nexusModifiers.some(item => item.type === 'mirror')) return false;
  pushHistory();
  const modifier = { id: `mod_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, type, enabled: true };
  if (type === 'subdivision') modifier.levels = Math.min(2, Math.max(1, Number(options.levels) || 1));
  if (type === 'mirror') modifier.axis = ['x','y','z'].includes(options.axis) ? options.axis : 'x';
  object.userData.nexusModifiers.push(modifier);
  rebuildModifierStack(object);
  window.dispatchEvent(new CustomEvent('nexus:modifiers', { detail: { id: object.userData.nexusId } }));
  return modifier.id;
}
function updateModifier(id, patch = {}) {
  const object = selected; if (!object?.isMesh || object.userData.nexusLocked) return false;
  const modifier = (object.userData.nexusModifiers || []).find(item => item.id === id); if (!modifier) return false;
  if (patch.enabled !== undefined) modifier.enabled = !!patch.enabled;
  if (patch.levels !== undefined && modifier.type === 'subdivision') modifier.levels = Math.min(2, Math.max(1, Number(patch.levels) || 1));
  if (patch.axis && modifier.type === 'mirror' && ['x','y','z'].includes(patch.axis)) modifier.axis = patch.axis;
  rebuildModifierStack(object); window.dispatchEvent(new CustomEvent('nexus:modifiers', { detail: { id: object.userData.nexusId } })); return true;
}
function removeModifier(id) {
  const object = selected; if (!object?.isMesh || object.userData.nexusLocked) return false;
  const stack = object.userData.nexusModifiers || []; const index = stack.findIndex(item => item.id === id); if (index < 0) return false;
  stack.splice(index,1); rebuildModifierStack(object);
  if (!stack.length && object.userData.nexusModifierBase) { object.userData.nexusModifierBase.dispose(); delete object.userData.nexusModifierBase; }
  window.dispatchEvent(new CustomEvent('nexus:modifiers', { detail: { id: object.userData.nexusId } })); return true;
}
function applyModifierStack() {
  const object = selected; if (!object?.isMesh || object.userData.nexusLocked) return false;
  if (!object.userData.nexusModifiers?.length) return false;
  // Current evaluated geometry becomes the new editable base.
  object.userData.nexusModifierBase?.dispose(); delete object.userData.nexusModifierBase;
  object.userData.nexusModifiers = [];
  const materials = Array.isArray(object.material) ? object.material : [object.material];
  materials.forEach(material => { if (material) material.wireframe = false; });
  window.dispatchEvent(new CustomEvent('nexus:modifiers', { detail: { id: object.userData.nexusId } })); return true;
}

function serializeObject(id) {
  const o = objects.get(id); if (!o) return null;
  const data = { id, name: o.name, type: o.userData.nexusType || 'MESH', visible: o.visible !== false, locked: !!o.userData.nexusLocked, position: o.position.toArray(), rotation: [o.rotation.x,o.rotation.y,o.rotation.z], scale: o.scale.toArray() };
  if (o.isMesh && o.geometry?.getAttribute('position')) {
    const pos = o.geometry.getAttribute('position');
    data.geometry = { positions: Array.from(pos.array), itemSize: pos.itemSize };
    data.modifiers = JSON.parse(JSON.stringify(o.userData.nexusModifiers || []));
    if (o.userData.nexusModifierBase) { const base = o.userData.nexusModifierBase.getAttribute('position'); data.modifierBase = { positions: Array.from(base.array), itemSize: 3 }; }
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (mat?.color) data.material = { color: `#${mat.color.getHexString()}`, roughness: mat.roughness ?? .5, metalness: mat.metalness ?? 0, clearcoat: mat.clearcoat ?? 0, clearcoatRoughness: mat.clearcoatRoughness ?? .25,
      textureSources: { ...(o.userData.nexusTextureSources || {}) }, textureRepeat: [...(o.userData.nexusTextureRepeat || [1, 1])] };
  }
  return data;
}
function restoreObject(item) {
  const mesh = addPrimitive(item.type || 'Cube', item.id, item.name);
  if (item.geometry?.positions?.length) {
    mesh.geometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(item.geometry.positions, item.geometry.itemSize || 3));
    geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    mesh.geometry = geometry;
  }
  if (item.material) {
    setSelectedMaterial(item.material);
    if (item.material.textureRepeat) setTextureRepeat(...item.material.textureRepeat);
    Object.entries(item.material.textureSources || {}).forEach(([channel, dataUrl]) => {
      applyTextureSource(mesh, channel, dataUrl).catch(error => console.warn('Texture restore failed:', channel, error));
    });
  }
  if (Array.isArray(item.modifiers) && item.modifiers.length) {
    mesh.userData.nexusModifiers = JSON.parse(JSON.stringify(item.modifiers));
    if (item.modifierBase?.positions?.length) mesh.userData.nexusModifierBase = geometryFromPositions(item.modifierBase.positions);
    else mesh.userData.nexusModifierBase = clonePositionGeometry(mesh.geometry);
    rebuildModifierStack(mesh);
  }
  if (item.position) mesh.position.fromArray(item.position);
  if (item.rotation) mesh.rotation.set(...item.rotation);
  if (item.scale) mesh.scale.fromArray(item.scale);
  mesh.visible = item.visible !== false;
  mesh.userData.nexusVisible = mesh.visible;
  mesh.userData.nexusLocked = !!item.locked;
  return mesh;
}

async function renderHighQuality(options = {}) {
  const maxTexture = renderer.capabilities.maxTextureSize || 4096;
  const maxPixels = 8294400;
  let width = Math.min(maxTexture, 4096, Math.max(320, Math.floor(Number(options.width) || renderConfig.width)));
  let height = Math.min(maxTexture, 4096, Math.max(180, Math.floor(Number(options.height) || renderConfig.height)));
  if (width * height > maxPixels) { const factor = Math.sqrt(maxPixels / (width * height)); width = Math.max(320, Math.floor(width * factor)); height = Math.max(180, Math.floor(height * factor)); }
  const supportedSamples = renderer.capabilities.isWebGL2 ? (renderer.capabilities.maxSamples || 4) : 0;
  const requestedSamples = Number(options.samples ?? renderConfig.samples);
  const samples = supportedSamples >= 2 && [2,4,8].includes(requestedSamples) ? Math.min(requestedSamples, supportedSamples) : 0;
  const sceneTarget = new THREE.WebGLRenderTarget(width, height, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false });
  const outputTarget = new THREE.WebGLRenderTarget(width, height, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false });
  sceneTarget.samples = samples;
  outputTarget.texture.colorSpace = THREE.SRGBColorSpace;
  const oldTexture = postUniforms.tDiffuse.value;
  const oldResolution = postUniforms.uResolution.value.clone();
  const oldTarget = renderer.getRenderTarget();
  const oldClearColor = renderer.getClearColor(new THREE.Color()).clone();
  const oldClearAlpha = renderer.getClearAlpha();
  const oldSceneBackground = scene.background;
  const helperVisibility = [grid.visible, axes.visible, selectionBox.visible];
  try {
    grid.visible = false; axes.visible = false; selectionBox.visible = false;
    if (options.transparent) scene.background = null;
    renderer.setClearColor(options.transparent ? 0x000000 : (scene.background?.isColor ? scene.background : 0x171b25), options.transparent ? 0 : 1);
    renderer.setRenderTarget(sceneTarget);
    renderer.setViewport(0, 0, width, height);
    renderer.setScissorTest(false);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    postUniforms.tDiffuse.value = sceneTarget.texture;
    postUniforms.uResolution.value.set(width, height);
    postUniforms.uTime.value = performance.now() * 0.001;
    renderer.setRenderTarget(outputTarget);
    renderer.clear(true, false, false);
    renderer.render(postScene, postCamera);
    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(outputTarget, 0, 0, width, height, pixels);
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { alpha: !!options.transparent });
    if (!context) throw new Error('Could not create PNG encoding canvas');
    const image = context.createImageData(width, height); const rowSize = width * 4;
    for (let y = 0; y < height; y++) { const source = (height - 1 - y) * rowSize; image.data.set(pixels.subarray(source, source + rowSize), y * rowSize); }
    context.putImageData(image, 0, 0);
    return { dataUrl: canvas.toDataURL('image/png'), width, height, samples, maxTexture };
  } finally {
    grid.visible = helperVisibility[0]; axes.visible = helperVisibility[1]; selectionBox.visible = helperVisibility[2];
    postUniforms.tDiffuse.value = oldTexture; postUniforms.uResolution.value.copy(oldResolution);
    scene.background = oldSceneBackground;
    renderer.setRenderTarget(oldTarget); renderer.setClearColor(oldClearColor, oldClearAlpha);
    sceneTarget.dispose(); outputTarget.dispose(); resize();
  }
}

window.Nexus3D = {
  THREE, scene, camera, renderer, controls, grid, axes, world,
  addPrimitive, loadModel, selectById, setTool, deleteSelected, duplicateSelected,
  setTransform, getTransform, setObjectVisibility, setObjectLocked, getObjectState, applyAnimatedTransform, frameSelected, setView, undo, redo, snapshot,
  setEditMode, setSelectionMode, extrudeSelectedFace, subdivideSelectedMesh, insetSelectedFace, mirrorSelectedMesh, setShading, setSnap, applySelectedTransform,
  getModifiers, addModifier, updateModifier, removeModifier, applyModifierStack,
  setSelectedMaterial, getSelectedMaterial, setSelectedTexture, clearSelectedTexture, setTextureRepeat, serializeObject, restoreObject,
  setSceneSettings, getSceneSettings, renderHighQuality,
  renderStill() {
    const helperVisibility = [grid.visible, axes.visible, selectionBox.visible];
    grid.visible = false; axes.visible = false; selectionBox.visible = false;
    renderFrame(performance.now());
    const png = renderer.domElement.toDataURL('image/png');
    grid.visible = helperVisibility[0]; axes.visible = helperVisibility[1]; selectionBox.visible = helperVisibility[2];
    return png;
  },
  clear() {
    for (const o of objects.values()) disposeObject(o);
    objects.clear(); undoStack.length = 0; redoStack.length = 0; setSelected(null);
  },
  getObjects() { return [...objects.values()]; },
  resize
};

viewport.querySelector('.viewport-grid')?.remove();
viewport.querySelector('.viewport-center')?.remove();
resize();
function animate(time=0) { requestAnimationFrame(animate); controls.update(); if (selected) selectionBox.box.setFromObject(selected); renderFrame(time); }
syncPostFX();
animate();
console.log('HEMANTA 3D NEXUS: Three.js scene engine ready');

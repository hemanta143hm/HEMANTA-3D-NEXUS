from pathlib import Path
p=Path('/mnt/data/nexus_phase10_work/app/src/main/assets/studio/js/engine.js')
s=p.read_text()
old="""const defaultSceneSettings = { background: '#171b25', ambient: 1.8, key: 2.6, fill: 0.8, spot: 0, point: 0, exposure: 1.1, fov: 50, shadows: true, quality: 'balanced' };
function getSceneSettings() {
  return {
    background: `#${scene.background.getHexString()}`,
    ambient: ambientLight.intensity,
    key: keyLight.intensity,
    fill: fillLight.intensity,
    spot: spotLight.intensity,
    point: pointLight.intensity,
    exposure: renderer.toneMappingExposure,
    fov: camera.fov,
    shadows: renderer.shadowMap.enabled,
    quality: activeQuality
  };
}
function setSceneSettings(values = {}) {
  const clamp = (value, min, max, fallback) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  if (values.background) scene.background.set(values.background);
  if (values.ambient !== undefined) ambientLight.intensity = clamp(values.ambient, 0, 5, ambientLight.intensity);
  if (values.key !== undefined) keyLight.intensity = clamp(values.key, 0, 8, keyLight.intensity);
  if (values.fill !== undefined) fillLight.intensity = clamp(values.fill, 0, 5, fillLight.intensity);
  if (values.spot !== undefined) spotLight.intensity = clamp(values.spot, 0, 12, spotLight.intensity);
  if (values.point !== undefined) pointLight.intensity = clamp(values.point, 0, 10, pointLight.intensity);
  if (values.shadows !== undefined) renderer.shadowMap.enabled = !!values.shadows;
  if (values.quality !== undefined) {
    activeQuality = ['performance', 'balanced', 'high'].includes(values.quality) ? values.quality : 'balanced';
    const ratios = { performance: 0.85, balanced: 1.25, high: 1.75 };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratios[activeQuality] || 1.25));
    resize();
    keyLight.shadow.mapSize.set(activeQuality === 'high' ? 2048 : activeQuality === 'performance' ? 512 : 1024, activeQuality === 'high' ? 2048 : activeQuality === 'performance' ? 512 : 1024);
    keyLight.shadow.map?.dispose();
  }
  if (values.exposure !== undefined) renderer.toneMappingExposure = clamp(values.exposure, 0.1, 3, renderer.toneMappingExposure);
  if (values.fov !== undefined) { camera.fov = clamp(values.fov, 20, 100, camera.fov); camera.updateProjectionMatrix(); }
  window.dispatchEvent(new CustomEvent('nexus:scenesettings', { detail: getSceneSettings() }));
  return getSceneSettings();
}
"""
new="""const defaultSceneSettings = { background: '#171b25', ambient: 1.8, key: 2.6, fill: 0.8, spot: 0, point: 0, exposure: 1.1, fov: 50, shadows: true, quality: 'balanced', environment: 'studio', environmentIntensity: 0.75, showEnvironment: false, sunAzimuth: 42, sunElevation: 48, keyColor: '#ffffff', fillColor: '#829cff' };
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
    fillColor: `#${fillLight.color.getHexString()}`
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
  window.dispatchEvent(new CustomEvent('nexus:scenesettings', { detail: getSceneSettings() }));
  return getSceneSettings();
}
"""
if old not in s:
    raise SystemExit('engine scene settings block not found')
s=s.replace(old,new)
p.write_text(s)

p=Path('/mnt/data/nexus_phase10_work/app/src/main/assets/studio/js/app.js')
s=p.read_text()
needle='''  addControl("Point Light", "point", "range", 0, 10, 0.1);

  const addSelect = (labelText, key, options) => {'''
replacement='''  addControl("Point Light", "point", "range", 0, 10, 0.1);
  addControl("Environment Strength", "environmentIntensity", "range", 0, 3, 0.05);
  addControl("Sun Azimuth", "sunAzimuth", "range", 0, 360, 1);
  addControl("Sun Elevation", "sunElevation", "range", 5, 85, 1);
  addControl("Key Light Color", "keyColor", "color");
  addControl("Fill Light Color", "fillColor", "color");

  const addSelect = (labelText, key, options) => {'''
if needle not in s: raise SystemExit('app controls insertion point not found')
s=s.replace(needle,replacement)
needle='''  addSelect("Viewport Quality", "quality", [["performance", "Performance"], ["balanced", "Balanced"], ["high", "High Quality"]]);

  const shadowLabel = document.createElement("label");'''
replacement='''  addSelect("Viewport Quality", "quality", [["performance", "Performance"], ["balanced", "Balanced"], ["high", "High Quality"]]);
  addSelect("Environment Map", "environment", [["studio", "Studio Softboxes"], ["sunset", "Warm Sunset"], ["overcast", "Overcast Sky"], ["night", "Night Studio"], ["warm", "Warm Interior"]]);

  const environmentLabel = document.createElement("label");
  environmentLabel.className = "scene-setting-toggle";
  const environmentToggle = document.createElement("input");
  environmentToggle.type = "checkbox";
  environmentToggle.checked = !!settings.showEnvironment;
  environmentToggle.addEventListener("change", () => {
    const next = window.Nexus3D?.setSceneSettings({ showEnvironment: environmentToggle.checked });
    if (Nexus.currentProject && next) {
      Nexus.currentProject.settings ||= {};
      Nexus.currentProject.settings.scene = next;
      saveCurrentProject(true);
    }
  });
  environmentLabel.append(environmentToggle, document.createTextNode(" Show environment in viewport"));
  panel.appendChild(environmentLabel);

  const shadowLabel = document.createElement("label");'''
if needle not in s: raise SystemExit('app select insertion point not found')
s=s.replace(needle,replacement)
p.write_text(s)

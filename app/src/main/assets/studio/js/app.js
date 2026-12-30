"use strict";

/* =========================================
   HEMANTA 3D NEXUS
   PHASE 1 - APPLICATION CONTROLLER
========================================= */

const Nexus = {
  version: "1.1.0",
  currentPage: "home",
  currentProject: null,
  projects: [],
  objects: [],
  assets: [],
  characters: [],
  renders: [],
  selectedObject: null,
  activeTool: "select",
  currentFrame: 1,
  animation: { fps: 24, start: 1, end: 120, keyframes: {} },
  isPlaying: false,
  playTimer: null,
  showGrid: true
};

const $ = id => document.getElementById(id);

const STORAGE = {
  projects: "hemanta_nexus_projects_v1",
  settings: "hemanta_nexus_settings_v1"
};

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn("Invalid stored data:", error);
    return fallback;
  }
}

function makeId() {
  return "nexus_" + Date.now().toString(36) +
    "_" + Math.random().toString(36).slice(2, 8);
}

function showToast(message) {
  const container = $("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 2800);
}

function setStatus(message, color) {
  const status = $("saveStatus");
  if (!status) return;

  status.textContent = message;
  status.style.color = color || "";

  if (message !== "Ready") {
    setTimeout(() => {
      if (status.textContent === message) {
        status.textContent = "Ready";
        status.style.color = "";
      }
    }, 2500);
  }
}

/* =========================================
   PROJECT DATA
========================================= */

function createEmptyProject(name) {
  return {
    id: makeId(),
    name: name.trim(),
    version: Nexus.version,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scene: {
      objects: [],
      activeObject: null,
      collections: [{ id: "collection_default", name: "Collection" }],
      activeCollection: "collection_default"
    },
    timeline: {
      fps: 24,
      start: 1,
      end: 120,
      current: 1
    },
    animation: { fps: 24, start: 1, end: 120, keyframes: {} },
    settings: {
      viewport: "perspective",
      grid: true,
      scene: { background: '#171b25', ambient: 1.8, key: 2.6, fill: 0.8, spot: 0, point: 0, exposure: 1.1, fov: 50, shadows: true, quality: 'balanced' }
    }
  };
}

function loadProjects() {
  Nexus.projects = safeParse(
    localStorage.getItem(STORAGE.projects), []
  );

  if (!Array.isArray(Nexus.projects)) {
    Nexus.projects = [];
  }

  renderRecentProjects();
}

function persistProjects() {
  try {
    localStorage.setItem(
      STORAGE.projects,
      JSON.stringify(Nexus.projects)
    );
    return true;
  } catch (error) {
    console.error(error);
    showToast("Storage full. Export your project for backup.");
    return false;
  }
}

function saveCurrentProject(silent = false) {
  if (!Nexus.currentProject) {
    showToast("Create or open a project first.");
    return false;
  }

  if (window.Nexus3D) {
    Nexus.objects = Nexus.objects.map(item => {
      const transform = window.Nexus3D.getTransform(item.id);
      const meshData = window.Nexus3D.serializeObject?.(item.id);
      return transform ? { ...item, ...transform, ...(meshData?.geometry ? { geometry: meshData.geometry } : {}), ...(meshData?.material ? { material: meshData.material } : {}), ...(meshData?.modifiers ? { modifiers: meshData.modifiers } : {}), ...(meshData?.modifierBase ? { modifierBase: meshData.modifierBase } : {}), visible: meshData?.visible ?? item.visible ?? true, locked: meshData?.locked ?? item.locked ?? false } : item;
    });
  }
  Nexus.currentProject.scene.objects = Nexus.objects;
  Nexus.currentProject.scene.activeObject = Nexus.selectedObject;
  Nexus.currentProject.scene.collections = Nexus.currentProject.scene.collections || [{ id: "collection_default", name: "Collection" }];
  Nexus.currentProject.scene.activeCollection = Nexus.activeCollection || Nexus.currentProject.scene.collections[0].id;
  Nexus.currentProject.timeline.current = Nexus.currentFrame;
  Nexus.currentProject.animation = JSON.parse(JSON.stringify(ensureAnimation()));
  Nexus.currentProject.settings ||= {};
  Nexus.currentProject.settings.scene = window.Nexus3D?.getSceneSettings?.() || Nexus.currentProject.settings.scene || {};
  Nexus.currentProject.updatedAt = new Date().toISOString();

  const index = Nexus.projects.findIndex(
    project => project.id === Nexus.currentProject.id
  );

  if (index >= 0) {
    Nexus.projects[index] = Nexus.currentProject;
  } else {
    Nexus.projects.unshift(Nexus.currentProject);
  }

  if (!persistProjects()) return false;

  renderRecentProjects();
  setStatus("Saved", "var(--green)");

  if (!silent) showToast("Project saved successfully.");

  return true;
}

function openProject(projectId) {
  const project = Nexus.projects.find(
    item => item.id === projectId
  );

  if (!project) {
    showToast("Project not found.");
    return;
  }

  Nexus.currentProject = JSON.parse(JSON.stringify(project));
  Nexus.objects = Array.isArray(project.scene?.objects)
    ? project.scene.objects : [];
  project.scene ||= {};
  project.scene.collections = Array.isArray(project.scene.collections) && project.scene.collections.length
    ? project.scene.collections : [{ id: "collection_default", name: "Collection" }];
  project.scene.activeCollection ||= project.scene.collections[0].id;
  Nexus.objects.forEach(item => { item.collectionId ||= project.scene.activeCollection; });
  Nexus.activeCollection = project.scene.activeCollection;

  Nexus.selectedObject = project.scene?.activeObject || null;
  Nexus.currentFrame = project.timeline?.current || 1;
  Nexus.animation = project.animation && typeof project.animation === "object"
    ? JSON.parse(JSON.stringify(project.animation))
    : { fps: project.timeline?.fps || 24, start: 1, end: 120, keyframes: {} };
  Nexus.animation.keyframes ||= {};

  if (window.Nexus3D) {
    window.Nexus3D.setSceneSettings(project.settings?.scene || { background: '#171b25', ambient: 1.8, key: 2.6, fill: 0.8, exposure: 1.1, fov: 50 });
    window.Nexus3D.clear();
    Nexus.objects.forEach(item => {
      if (item.type === 'GLTF') return;
      const mesh = item.geometry
        ? window.Nexus3D.restoreObject(item)
        : window.Nexus3D.addPrimitive(item.type || 'Cube', item.id, item.name);
      if (item.position) mesh.position.fromArray(item.position);
      if (item.rotation) mesh.rotation.set(...item.rotation);
      if (item.scale) mesh.scale.fromArray(item.scale);
      window.Nexus3D.setObjectVisibility?.(item.id, item.visible !== false);
      window.Nexus3D.setObjectLocked?.(item.id, !!item.locked);
    });
    window.Nexus3D.selectById(Nexus.selectedObject);
  }

  updateEditor();
  showPage("editor");
  setFrame(Nexus.currentFrame);
  showToast("Project opened.");
}

function downloadJSON(data, filename) {
  const json = JSON.stringify(data, null, 2);

  if (
    window.NexusAndroid &&
    typeof window.NexusAndroid.saveProjectFile === "function"
  ) {
    window.NexusAndroid.saveProjectFile(json, filename);
    return;
  }

  showToast("Native Android save is unavailable.");
}

function exportCurrentProject() {
  if (!Nexus.currentProject) {
    showToast("No project to export.");
    return;
  }

  saveCurrentProject(true);

  const safeName = Nexus.currentProject.name
    .replace(/[^a-z0-9_-]/gi, "_");

  downloadJSON(
    {
      format: "HEMANTA_3D_NEXUS_PROJECT",
      version: Nexus.version,
      project: Nexus.currentProject
    },
    safeName + ".nexus.json"
  );

  showToast("Project export requested.");
}

function importProjectFile(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const project = data.project || data;

      if (
        !project ||
        typeof project.name !== "string" ||
        !project.scene
      ) {
        throw new Error("Invalid project format");
      }

      project.id = makeId();
      project.updatedAt = new Date().toISOString();
      project.scene.objects = Array.isArray(project.scene.objects)
        ? project.scene.objects : [];

      Nexus.projects.unshift(project);
      persistProjects();
      renderRecentProjects();

      showToast("Project imported successfully.");
      openProject(project.id);
    } catch (error) {
      console.error(error);
      showToast("Invalid NEXUS project file.");
    }
  };

  reader.onerror = () => showToast("Could not read project file.");
  reader.readAsText(file);
}

/* =========================================
   HOME AND RECENT PROJECTS
========================================= */

function renderRecentProjects() {
  const container = $("recentProjects");
  if (!container) return;

  $("recentCount").textContent =
    Nexus.projects.length + " PROJECTS";

  container.replaceChildren();

  if (!Nexus.projects.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    const icon = document.createElement("span");
    icon.textContent = "▱";

    const title = document.createElement("strong");
    title.textContent = "No projects yet";

    const description = document.createElement("small");
    description.textContent =
      "Create your first 3D project to get started.";

    empty.append(icon, title, description);
    container.appendChild(empty);
    return;
  }

  Nexus.projects.slice(0, 8).forEach(project => {
    const card = document.createElement("button");
    card.className = "action-card";
    card.type = "button";

    const icon = document.createElement("span");
    icon.className = "action-icon";
    icon.textContent = "◈";

    const title = document.createElement("strong");
    title.textContent = project.name;

    const description = document.createElement("small");
    const count = project.scene?.objects?.length || 0;
    description.textContent = count + " objects · " +
      new Date(project.updatedAt || project.createdAt)
        .toLocaleDateString();

    card.append(icon, title, description);
    card.addEventListener("click", () => openProject(project.id));

    container.appendChild(card);
  });
}

/* =========================================
   NAVIGATION
========================================= */

function showPage(page) {
  stopPlayback();

  const pages = {
    home: "homeScreen",
    editor: "editorScreen",
    characters: "libraryScreen",
    assets: "libraryScreen",
    gallery: "libraryScreen",
    settings: "settingsScreen"
  };

  const targetId = pages[page] || "homeScreen";

  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  $(targetId).classList.add("active");

  Nexus.currentPage = page;

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  if (["characters", "assets", "gallery"].includes(page)) {
    renderLibrary(page);
  }

  const menu = $("topMenu");
  if (menu) menu.classList.remove("open");
}

function renderLibrary(page) {
  const settings = {
    characters: {
      title: "Character Library",
      description: "Your imported 3D character collection."
    },
    assets: {
      title: "Asset Library",
      description: "Manage your 3D objects and resources."
    },
    gallery: {
      title: "Render Gallery",
      description: "Your saved render collection."
    }
  };

  const config = settings[page];
  $("libraryTitle").textContent = config.title;
  $("libraryDescription").textContent = config.description;

  const content = $("libraryContent");
  content.replaceChildren();

  let items = page === "characters"
    ? Nexus.characters
    : page === "assets"
      ? Nexus.assets
      : Nexus.renders;

  const search = $("librarySearch").value.trim().toLowerCase();

  items = items.filter(item =>
    item.name.toLowerCase().includes(search)
  );

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    const icon = document.createElement("span");
    icon.textContent = page === "characters" ? "♟" : "▧";

    const title = document.createElement("strong");
    title.textContent = "Library is empty";

    const description = document.createElement("small");
    description.textContent = "Import files to add resources.";

    empty.append(icon, title, description);
    content.appendChild(empty);
    return;
  }

  items.forEach(item => {
    const card = document.createElement("div");
    card.className = "settings-card";

    const title = document.createElement("strong");
    title.textContent = item.name;

    const info = document.createElement("p");
    info.textContent = item.type || "Imported resource";

    card.append(title, info);
    content.appendChild(card);
  });
}

/* =========================================
   PROJECT CREATION
========================================= */

function openProjectDialog() {
  $("projectModal").classList.add("open");
  $("newProjectName").value = "";
  $("newProjectName").focus();
}

function closeProjectDialog() {
  $("projectModal").classList.remove("open");
}

function createProject() {
  const input = $("newProjectName");
  const name = input.value.trim();

  if (!name) {
    showToast("Enter a project name.");
    input.focus();
    return;
  }

  const project = createEmptyProject(name);

  Nexus.currentProject = project;
  Nexus.objects = [];
  Nexus.selectedObject = null;
  Nexus.currentProject.scene.collections = [{ id: "collection_default", name: "Collection" }];
  Nexus.currentProject.scene.activeCollection = "collection_default";
  Nexus.activeCollection = "collection_default";
  Nexus.currentFrame = 1;
  Nexus.animation = { fps: 24, start: 1, end: 120, keyframes: {} };
  if (window.Nexus3D) {
    window.Nexus3D.clear();
    window.Nexus3D.setSceneSettings(project.settings.scene);
  }

  Nexus.projects.unshift(project);
  persistProjects();

  updateEditor();
  closeProjectDialog();
  showPage("editor");

  showToast("New project created.");
}

/* =========================================
   EDITOR AND OUTLINER
========================================= */

function updateEditor() {
  if (!Nexus.currentProject) return;

  $("projectTitle").textContent = Nexus.currentProject.name;
  $("objectCount").textContent =
    Nexus.objects.length + " Objects";

  $("editorMode").textContent = "OBJECT MODE";

  renderOutliner();
  renderProperties();
  updateTimeline();
}

function ensureCollections() {
  if (!Nexus.currentProject) return [];
  const scene = Nexus.currentProject.scene ||= {};
  if (!Array.isArray(scene.collections) || !scene.collections.length) scene.collections = [{ id: "collection_default", name: "Collection" }];
  scene.collections.forEach(collection => { if (!collection.id) collection.id = makeId(); if (!collection.name) collection.name = "Collection"; });
  Nexus.activeCollection = scene.activeCollection || Nexus.activeCollection || scene.collections[0].id;
  if (!scene.collections.some(item => item.id === Nexus.activeCollection)) Nexus.activeCollection = scene.collections[0].id;
  scene.activeCollection = Nexus.activeCollection;
  Nexus.objects.forEach(object => { if (!object.collectionId || !scene.collections.some(c => c.id === object.collectionId)) object.collectionId = scene.collections[0].id; });
  return scene.collections;
}

function renderCollectionControls() {
  const select = $("activeCollectionSelect");
  if (!select || !Nexus.currentProject) return;
  const collections = ensureCollections();
  select.replaceChildren();
  collections.forEach(collection => {
    const option = document.createElement("option"); option.value = collection.id; option.textContent = collection.name; select.appendChild(option);
  });
  select.value = Nexus.activeCollection;
}

function addCollection() {
  if (!Nexus.currentProject) return showToast("Create a project first.");
  const collections = ensureCollections();
  const name = "Collection " + (collections.length + 1);
  const collection = { id: makeId(), name };
  collections.push(collection); Nexus.activeCollection = collection.id;
  saveCurrentProject(true); renderOutliner(); showToast("Collection created.");
}

function renameActiveCollection() {
  const collection = ensureCollections().find(item => item.id === Nexus.activeCollection);
  if (!collection) return;
  const next = prompt("Collection name:", collection.name);
  if (next === null) return;
  const name = next.trim().slice(0, 48);
  if (!name) return showToast("Collection name cannot be empty.");
  collection.name = name; saveCurrentProject(true); renderOutliner();
}

function deleteActiveCollection() {
  const collections = ensureCollections();
  if (collections.length <= 1) return showToast("At least one collection is required.");
  const index = collections.findIndex(item => item.id === Nexus.activeCollection);
  if (index < 0) return;
  const [removed] = collections.splice(index, 1);
  const target = collections[0];
  Nexus.objects.forEach(object => { if (object.collectionId === removed.id) object.collectionId = target.id; });
  Nexus.activeCollection = target.id; saveCurrentProject(true); renderOutliner();
  showToast("Collection deleted; its objects were kept.");
}

function moveSelectedToActiveCollection() {
  const object = getSelectedObject();
  if (!object) return showToast("Select an object first.");
  object.collectionId = Nexus.activeCollection || ensureCollections()[0].id;
  saveCurrentProject(true); renderOutliner(); showToast("Object moved to active collection.");
}

function applyMaterialPreset(name) {
  if (!getSelectedObject()) return showToast("Select an object before applying a material.");
  const presets = {
    clay: { color: "#b66b52", roughness: .88, metalness: 0 },
    metal: { color: "#8795a8", roughness: .24, metalness: .92 },
    gold: { color: "#e7b94f", roughness: .2, metalness: .86 },
    plastic: { color: "#5b8ee8", roughness: .28, metalness: .04 },
    rubber: { color: "#292d36", roughness: .96, metalness: 0 },
    ice: { color: "#8bc9e8", roughness: .16, metalness: .08 }
  };
  const preset = presets[name];
  if (!preset || !window.Nexus3D?.setSelectedMaterial(preset)) return showToast("Material could not be applied.");
  saveCurrentProject(true); renderProperties(); showToast(name[0].toUpperCase() + name.slice(1) + " material applied.");
}

function renderOutliner() {
  const container = $("sceneObjects");
  container.replaceChildren();
  if (!Nexus.currentProject) { container.textContent = "Open a project to manage the scene."; return; }
  const collections = ensureCollections();
  renderCollectionControls();
  collections.forEach(collection => {
    const group = document.createElement("section"); group.className = "nexus-collection-group"; group.dataset.collectionId = collection.id;
    group.addEventListener("dragover", event => { event.preventDefault(); group.classList.add("drop-target"); });
    group.addEventListener("dragleave", () => group.classList.remove("drop-target"));
    group.addEventListener("drop", event => { event.preventDefault(); group.classList.remove("drop-target"); const id = event.dataTransfer.getData("text/nexus-object"); const item = Nexus.objects.find(entry => entry.id === id); if (item) { item.collectionId = collection.id; Nexus.activeCollection = collection.id; saveCurrentProject(true); renderOutliner(); showToast("Object moved to " + collection.name + "."); } });
    const heading = document.createElement("div"); heading.className = "nexus-collection-heading";
    const title = document.createElement("span"); title.textContent = "▾ " + collection.name;
    const count = document.createElement("small");
    const members = Nexus.objects.filter(object => object.collectionId === collection.id);
    count.textContent = String(members.length);
    heading.append(title, count); group.appendChild(heading);
    if (!members.length) { const empty = document.createElement("div"); empty.className = "nexus-collection-empty"; empty.textContent = "Empty collection"; group.appendChild(empty); }
    members.forEach(object => {
      const row = document.createElement("div"); row.className = "nexus-outliner-row"; row.dataset.objectId = object.id; row.draggable = true;
      row.addEventListener("dragstart", event => { event.dataTransfer.setData("text/nexus-object", object.id); event.dataTransfer.effectAllowed = "move"; });
      const select = document.createElement("button"); select.className = "outliner-item nexus-outliner-select"; select.type = "button";
      select.textContent = (object.type === "GLTF" ? "▣  " : "◇  ") + object.name; select.title = object.name;
      if (object.id === Nexus.selectedObject) select.classList.add("selected");
      select.addEventListener("click", () => { Nexus.selectedObject = object.id; Nexus.activeCollection = collection.id; window.Nexus3D?.selectById(object.id); renderOutliner(); renderProperties(); });
      const state = window.Nexus3D?.getObjectState?.(object.id) || { visible: object.visible !== false, locked: !!object.locked };
      const eye = document.createElement("button"); eye.type = "button"; eye.className = "outliner-state-btn" + (state.visible ? "" : " is-off"); eye.textContent = state.visible ? "◉" : "○"; eye.title = state.visible ? "Hide object" : "Show object";
      eye.addEventListener("click", event => { event.stopPropagation(); const visible = window.Nexus3D?.setObjectVisibility(object.id, !state.visible); object.visible = visible; if (!visible && Nexus.selectedObject === object.id) Nexus.selectedObject = null; saveCurrentProject(true); renderOutliner(); renderProperties(); });
      const lock = document.createElement("button"); lock.type = "button"; lock.className = "outliner-state-btn" + (state.locked ? " is-locked" : ""); lock.textContent = state.locked ? "▣" : "▢"; lock.title = state.locked ? "Unlock object" : "Lock object";
      lock.addEventListener("click", event => { event.stopPropagation(); object.locked = window.Nexus3D?.setObjectLocked(object.id, !state.locked) ?? !state.locked; saveCurrentProject(true); renderOutliner(); renderProperties(); });
      row.append(select, eye, lock); group.appendChild(row);
    });
    container.appendChild(group);
  });
  $("objectCount").textContent = Nexus.objects.length + " Objects · " + collections.length + " Collections";
}

function getSelectedObject() {
  return Nexus.objects.find(
    object => object.id === Nexus.selectedObject
  ) || null;
}

function renderSceneSettings(panel) {
  const heading = document.createElement("h3");
  heading.textContent = "Scene & Camera";
  panel.appendChild(heading);
  const settings = window.Nexus3D?.getSceneSettings?.() || { background: "#171b25", ambient: 1.8, key: 2.6, fill: 0.8, spot: 0, point: 0, exposure: 1.1, fov: 50, shadows: true, quality: 'balanced' };
  const addControl = (labelText, key, type, min, max, step) => {
    const label = document.createElement("label");
    label.className = "scene-setting-label";
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = type;
    input.value = settings[key];
    if (type === "range") { input.min = min; input.max = max; input.step = step; }
    input.addEventListener("input", () => {
      const value = type === "color" ? input.value : Number(input.value);
      const next = window.Nexus3D?.setSceneSettings({ [key]: value });
      const output = label.querySelector("output");
      if (output && next) output.textContent = Number(next[key]).toFixed(2);
      if (Nexus.currentProject) {
        Nexus.currentProject.settings ||= {};
        Nexus.currentProject.settings.scene = next;
        saveCurrentProject(true);
      }
    });
    label.appendChild(input);
    if (type === "range") {
      const output = document.createElement("output");
      output.textContent = Number(settings[key]).toFixed(2);
      label.appendChild(output);
    }
    panel.appendChild(label);
  };
  addControl("World Background", "background", "color");
  addControl("Ambient Light", "ambient", "range", 0, 5, 0.05);
  addControl("Key Light", "key", "range", 0, 8, 0.05);
  addControl("Fill Light", "fill", "range", 0, 5, 0.05);
  addControl("Render Exposure", "exposure", "range", 0.1, 3, 0.05);
  addControl("Camera Field of View", "fov", "range", 20, 100, 1);
  addControl("Spot Light", "spot", "range", 0, 12, 0.1);
  addControl("Point Light", "point", "range", 0, 10, 0.1);
  addControl("Environment Strength", "environmentIntensity", "range", 0, 3, 0.05);
  addControl("Sun Azimuth", "sunAzimuth", "range", 0, 360, 1);
  addControl("Sun Elevation", "sunElevation", "range", 5, 85, 1);
  addControl("Key Light Color", "keyColor", "color");
  addControl("Fill Light Color", "fillColor", "color");

  const addSelect = (labelText, key, options) => {
    const label = document.createElement("label");
    label.className = "scene-setting-label scene-setting-select";
    label.textContent = labelText;
    const select = document.createElement("select");
    options.forEach(([value, text]) => {
      const option = document.createElement("option");
      option.value = value; option.textContent = text;
      select.appendChild(option);
    });
    select.value = settings[key] || options[0][0];
    select.addEventListener("change", () => {
      const next = window.Nexus3D?.setSceneSettings({ [key]: select.value });
      if (Nexus.currentProject && next) {
        Nexus.currentProject.settings ||= {};
        Nexus.currentProject.settings.scene = next;
        saveCurrentProject(true);
      }
    });
    label.appendChild(select); panel.appendChild(label);
  };
  addSelect("Viewport Quality", "quality", [["performance", "Performance"], ["balanced", "Balanced"], ["high", "High Quality"]]);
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

  const shadowLabel = document.createElement("label");
  shadowLabel.className = "scene-setting-toggle";
  const shadow = document.createElement("input");
  shadow.type = "checkbox"; shadow.checked = settings.shadows !== false;
  shadow.addEventListener("change", () => {
    const next = window.Nexus3D?.setSceneSettings({ shadows: shadow.checked });
    if (Nexus.currentProject && next) {
      Nexus.currentProject.settings ||= {};
      Nexus.currentProject.settings.scene = next;
      saveCurrentProject(true);
    }
  });
  shadowLabel.append(shadow, document.createTextNode(" Enable real-time shadows"));
  panel.appendChild(shadowLabel);
}

function renderProperties() {
  const panel = $("propertiesPanel");
  const object = getSelectedObject();

  panel.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Object Properties";
  panel.appendChild(heading);
  renderSceneSettings(panel);

  if (!object) {
    const empty = document.createElement("div");
    empty.className = "property-empty";
    empty.textContent = "Select an object to view its properties.";
    panel.appendChild(empty);
    return;
  }

  const nameLabel = document.createElement("label");
  nameLabel.textContent = "Object Name";

  const nameInput = document.createElement("input");
  nameInput.value = object.name;
  nameInput.style.width = "100%";

  nameInput.addEventListener("change", () => {
    object.name = nameInput.value.trim() || "Object";
    const mesh = window.Nexus3D?.selectById(object.id);
    if (mesh) mesh.name = object.name;
    renderOutliner();
    saveCurrentProject(true);
  });

  panel.append(nameLabel, nameInput);

  const type = document.createElement("p");
  type.textContent = "Type: " + object.type;
  type.style.marginTop = "14px";
  type.style.color = "var(--muted)";
  panel.appendChild(type);

  const state = window.Nexus3D?.getObjectState?.(object.id) || { visible: object.visible !== false, locked: !!object.locked };
  const stateLine = document.createElement("p");
  stateLine.className = "nexus-object-state";
  stateLine.textContent = `${state.visible ? "Visible" : "Hidden"} · ${state.locked ? "Locked" : "Editable"}`;
  panel.appendChild(stateLine);

  const transform = window.Nexus3D?.getTransform(object.id) || object;
  const addVectorEditor = (title, key, values, multiplier) => {
    const heading = document.createElement("h4");
    heading.textContent = title;
    heading.style.cssText = "margin:16px 0 6px;color:var(--text);font-size:12px";
    panel.appendChild(heading);
    const line = document.createElement("div");
    line.className = "nexus-vector-fields";
    ['X','Y','Z'].forEach((axis, index) => {
      const wrap = document.createElement("label");
      wrap.textContent = axis;
      const input = document.createElement("input");
      input.type = "number"; input.step = "0.1"; input.disabled = state.locked;
      input.value = Number(values?.[index] ?? (key === 'scale' ? 1 : 0)).toFixed(2);
      input.setAttribute('aria-label', title + ' ' + axis);
      input.addEventListener("change", () => {
        const next = (transform[key] || [0,0,0]).slice();
        next[index] = Number(input.value);
        window.Nexus3D?.setTransform(object.id, key, next);
        transform[key] = next;
        saveCurrentProject(true);
      });
      wrap.appendChild(input); line.appendChild(wrap);
    });
    panel.appendChild(line);
  };
  addVectorEditor("Location", "position", transform.position);
  addVectorEditor("Rotation (radians)", "rotation", transform.rotation);
  addVectorEditor("Scale", "scale", transform.scale || [1,1,1]);

  const material = window.Nexus3D?.getSelectedMaterial?.();
  if (material) {
    const materialTitle = document.createElement("h4");
    materialTitle.textContent = "Material";
    materialTitle.style.cssText = "margin:16px 0 6px;color:var(--text);font-size:12px";
    panel.appendChild(materialTitle);
    const materialWrap = document.createElement("div");
    materialWrap.className = "material-control";
    const addMaterialInput = (labelText, type, value, key, min, max) => {
      const label = document.createElement("label"); label.textContent = labelText;
      const input = document.createElement("input"); input.type = type; input.value = value; input.disabled = state.locked;
      if (type === "range") { input.min = min; input.max = max; input.step = "0.01"; }
      input.addEventListener("input", () => {
        const current = window.Nexus3D?.getSelectedMaterial?.();
        if (current) { current[key] = type === "range" ? Number(input.value) : input.value; window.Nexus3D?.setSelectedMaterial(current); }
      });
      input.addEventListener("change", () => saveCurrentProject(true));
      label.appendChild(input); materialWrap.appendChild(label);
    };
    addMaterialInput("Base Color", "color", material.color, "color");
    addMaterialInput("Roughness", "range", material.roughness, "roughness", 0, 1);
    addMaterialInput("Metalness", "range", material.metalness, "metalness", 0, 1);
    addMaterialInput("Clearcoat", "range", material.clearcoat ?? 0, "clearcoat", 0, 1);
    addMaterialInput("Clearcoat Roughness", "range", material.clearcoatRoughness ?? .25, "clearcoatRoughness", 0, 1);
    panel.appendChild(materialWrap);

    const textureTitle = document.createElement("h4");
    textureTitle.textContent = "PBR Texture Maps";
    textureTitle.style.cssText = "margin:14px 0 6px;color:var(--text);font-size:12px";
    panel.appendChild(textureTitle);
    const textureGrid = document.createElement("div");
    textureGrid.className = "nexus-texture-grid";
    const textureLabels = { color: "Base Color", normal: "Normal", roughness: "Roughness", metalness: "Metallic", ao: "Ambient Occlusion" };
    Object.entries(textureLabels).forEach(([channel, labelText]) => {
      const row = document.createElement("div"); row.className = "nexus-texture-row";
      const label = document.createElement("span"); label.textContent = labelText;
      const load = document.createElement("button"); load.type = "button"; load.textContent = material.textures?.[channel] ? "Replace" : "Load"; load.disabled = state.locked;
      load.addEventListener("click", () => { const picker = $("textureFileInput"); picker.dataset.textureChannel = channel; picker.click(); });
      const clear = document.createElement("button"); clear.type = "button"; clear.textContent = "×"; clear.title = "Clear texture"; clear.disabled = state.locked || !material.textures?.[channel];
      clear.addEventListener("click", () => { window.Nexus3D?.clearSelectedTexture(channel); saveCurrentProject(true); renderProperties(); });
      row.append(label, load, clear); textureGrid.appendChild(row);
    });
    panel.appendChild(textureGrid);
    const repeatLine = document.createElement("div"); repeatLine.className = "nexus-texture-repeat";
    const repeatLabel = document.createElement("span"); repeatLabel.textContent = "Texture Tiling";
    const repeatX = document.createElement("input"); repeatX.type = "number"; repeatX.min = "0.1"; repeatX.max = "20"; repeatX.step = "0.1"; repeatX.value = material.repeat?.[0] ?? 1; repeatX.disabled = state.locked; repeatX.setAttribute("aria-label", "Texture tiling X");
    const repeatY = document.createElement("input"); repeatY.type = "number"; repeatY.min = "0.1"; repeatY.max = "20"; repeatY.step = "0.1"; repeatY.value = material.repeat?.[1] ?? 1; repeatY.disabled = state.locked; repeatY.setAttribute("aria-label", "Texture tiling Y");
    const applyRepeat = () => { window.Nexus3D?.setTextureRepeat(Number(repeatX.value), Number(repeatY.value)); saveCurrentProject(true); };
    repeatX.addEventListener("change", applyRepeat); repeatY.addEventListener("change", applyRepeat);
    repeatLine.append(repeatLabel, repeatX, repeatY); panel.appendChild(repeatLine);
  }

  // Phase 15: editable non-destructive modifier stack.
  const modifierTitle = document.createElement("h4");
  modifierTitle.textContent = "Modifier Stack";
  modifierTitle.style.cssText = "margin:18px 0 7px;color:var(--text);font-size:12px";
  panel.appendChild(modifierTitle);
  const modifierHint = document.createElement("p");
  modifierHint.className = "nexus-panel-hint";
  modifierHint.textContent = "Live stack: Mirror, Subdivision, Wireframe and Smooth. Subdivision is limited to 2 levels for mobile safety.";
  panel.appendChild(modifierHint);
  const modifierAddLine = document.createElement("div");
  modifierAddLine.className = "nexus-modifier-add";
  const modifierSelect = document.createElement("select");
  modifierSelect.setAttribute("aria-label", "Modifier type");
  [["subdivision","Subdivision"],["mirror","Mirror"],["wireframe","Wireframe"],["smooth","Smooth Normals"]].forEach(([value,label]) => { const option=document.createElement("option"); option.value=value; option.textContent=label; modifierSelect.appendChild(option); });
  const modifierAdd = document.createElement("button"); modifierAdd.type="button"; modifierAdd.textContent="Add"; modifierAdd.disabled=state.locked || !object.type || object.type === "GLTF";
  modifierAdd.addEventListener("click", () => {
    const id = window.Nexus3D?.addModifier(modifierSelect.value);
    if (id) { saveCurrentProject(true); renderProperties(); showToast("Modifier added to stack."); }
    else showToast("Modifier could not be added to this object.");
  });
  modifierAddLine.append(modifierSelect, modifierAdd); panel.appendChild(modifierAddLine);
  const modifierList = document.createElement("div"); modifierList.className="nexus-modifier-list";
  const modifiers = window.Nexus3D?.getModifiers(object.id) || [];
  if (!modifiers.length) { const empty=document.createElement("div"); empty.className="nexus-modifier-empty"; empty.textContent="No modifiers. Add one above."; modifierList.appendChild(empty); }
  modifiers.forEach(modifier => {
    const card=document.createElement("div"); card.className="nexus-modifier-card";
    const top=document.createElement("div"); top.className="nexus-modifier-top";
    const name=document.createElement("strong"); name.textContent=({subdivision:"Subdivision",mirror:"Mirror",wireframe:"Wireframe",smooth:"Smooth Normals"})[modifier.type] || modifier.type;
    const enabled=document.createElement("input"); enabled.type="checkbox"; enabled.checked=modifier.enabled !== false; enabled.disabled=state.locked; enabled.setAttribute("aria-label", "Enable modifier");
    enabled.addEventListener("change",()=>{ window.Nexus3D?.updateModifier(modifier.id,{enabled:enabled.checked}); saveCurrentProject(true); });
    const remove=document.createElement("button"); remove.type="button"; remove.textContent="×"; remove.title="Remove modifier"; remove.disabled=state.locked;
    remove.addEventListener("click",()=>{ window.Nexus3D?.removeModifier(modifier.id); saveCurrentProject(true); renderProperties(); });
    top.append(name,enabled,remove); card.appendChild(top);
    if (modifier.type === "subdivision") {
      const label=document.createElement("label"); label.textContent="Levels";
      const levels=document.createElement("select"); levels.disabled=state.locked;
      [1,2].forEach(value=>{ const option=document.createElement("option"); option.value=String(value); option.textContent=String(value); levels.appendChild(option); });
      levels.value=String(modifier.levels || 1);
      levels.addEventListener("change",()=>{ window.Nexus3D?.updateModifier(modifier.id,{levels:Number(levels.value)}); saveCurrentProject(true); });
      label.appendChild(levels); card.appendChild(label);
    }
    if (modifier.type === "mirror") {
      const label=document.createElement("label"); label.textContent="Axis";
      const axis=document.createElement("select"); axis.disabled=state.locked;
      ["x","y","z"].forEach(value=>{ const option=document.createElement("option"); option.value=value; option.textContent=value.toUpperCase(); axis.appendChild(option); });
      axis.value=modifier.axis || "x";
      axis.addEventListener("change",()=>{ window.Nexus3D?.updateModifier(modifier.id,{axis:axis.value}); saveCurrentProject(true); });
      label.appendChild(axis); card.appendChild(label);
    }
    modifierList.appendChild(card);
  });
  panel.appendChild(modifierList);
  const applyModifiers=document.createElement("button"); applyModifiers.type="button"; applyModifiers.className="nexus-apply-modifiers"; applyModifiers.textContent="Apply Modifier Stack"; applyModifiers.disabled=state.locked || !modifiers.length;
  applyModifiers.addEventListener("click",()=>{ if(window.Nexus3D?.applyModifierStack()){ saveCurrentProject(true); renderProperties(); showToast("Modifiers applied to mesh geometry."); } });
  panel.appendChild(applyModifiers);

  const deleteButton = document.createElement("button");
  deleteButton.textContent = "Delete Object";
  deleteButton.style.cssText =
    "margin-top:20px;padding:10px;background:#6c2938;border-radius:6px;width:100%";

  deleteButton.disabled = state.locked;
  deleteButton.addEventListener("click", () => {
    if (state.locked) return;
    Nexus.objects = Nexus.objects.filter(
      item => item.id !== object.id
    );
    window.Nexus3D?.selectById(object.id);
    window.Nexus3D?.deleteSelected();

    Nexus.selectedObject = null;
    updateEditor();
    saveCurrentProject(true);
    showToast("Object deleted.");
  });

  panel.appendChild(deleteButton);
}

function addObject(type) {
  if (!Nexus.currentProject) {
    showToast("Create a project first.");
    return;
  }

  const object = {
    id: makeId(),
    name: type + " " +
      (Nexus.objects.length + 1),
    type,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    visible: true,
    locked: false,
    collectionId: Nexus.activeCollection || ensureCollections()[0]?.id || "collection_default"
  };

  Nexus.objects.push(object);
  Nexus.selectedObject = object.id;
  window.Nexus3D?.addPrimitive(type, object.id, object.name);

  updateEditor();
  saveCurrentProject(true);

  showToast(type + " added to scene.");
}

/* =========================================
   TOOLS AND MENUS
========================================= */

function activateTool(tool) {
  Nexus.activeTool = tool;

  document.querySelectorAll(".tool").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tool === tool
    );
  });

  window.Nexus3D?.setTool(tool);
  if (tool === "add") {
    handleMenu("Add");
    return;
  }
  if (tool === "transform") {
    window.Nexus3D?.frameSelected();
  }
  showToast(tool.charAt(0).toUpperCase() +
    tool.slice(1) + " tool selected.");
}

function handleMenu(menu) {
  switch (menu) {
    case "File":
      showToast("File menu");
      showPage("home");
      break;

    case "Edit":
      showToast("Edit tools are being prepared.");
      break;

    case "Add":
      if (!Nexus.currentProject) {
        showToast("Create a project first.");
        break;
      }
      addObject("Cube");
      break;

    case "Object":
      showToast("Select an object from Outliner.");
      break;

    case "View":
      $("viewportGrid").click();
      break;

    case "Render":
      showToast("Rendering engine will be added in Phase 7.");
      break;
  }
}

/* =========================================
   TIMELINE + TRANSFORM KEYFRAMES
========================================= */

function ensureAnimation() {
  if (!Nexus.animation || typeof Nexus.animation !== "object") Nexus.animation = { fps: 24, start: 1, end: 120, keyframes: {} };
  Nexus.animation.keyframes ||= {};
  return Nexus.animation;
}
function selectedKeyframes() {
  const frames = ensureAnimation().keyframes[Nexus.selectedObject];
  return (Array.isArray(frames) ? frames : []).slice().sort((a, b) => a.frame - b.frame);
}
function renderKeyframeTrack() {
  const track = $("keyframeTrack");
  if (!track) return;
  track.innerHTML = "";
  selectedKeyframes().forEach(key => {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "keyframe-marker" + (key.frame === Nexus.currentFrame ? " active" : "");
    marker.style.left = `${((key.frame - 1) / 119) * 100}%`;
    marker.title = `Go to keyframe ${key.frame}`;
    marker.setAttribute("aria-label", `Keyframe ${key.frame}`);
    marker.addEventListener("click", () => setFrame(key.frame));
    track.appendChild(marker);
  });
}
function applyAnimationAtFrame(frame) {
  if (!window.Nexus3D) return;
  Object.entries(ensureAnimation().keyframes).forEach(([id, raw]) => {
    const frames = Array.isArray(raw) ? raw.slice().sort((a, b) => a.frame - b.frame) : [];
    if (!frames.length) return;
    let before = null; let after = null;
    for (const key of frames) { if (key.frame <= frame) before = key; if (key.frame >= frame) { after = key; break; } }
    before ||= frames[0]; after ||= frames[frames.length - 1];
    const span = after.frame - before.frame;
    const t = span > 0 ? Math.max(0, Math.min(1, (frame - before.frame) / span)) : 0;
    const mix = (a, b) => a.map((value, i) => value + (b[i] - value) * t);
    window.Nexus3D.applyAnimatedTransform(id, { position: mix(before.position, after.position), rotation: mix(before.rotation, after.rotation), scale: mix(before.scale, after.scale) });
  });
}
function insertKeyframe() {
  if (!Nexus.selectedObject || !window.Nexus3D) { showToast("Select an object before inserting a keyframe."); return; }
  const transform = window.Nexus3D.getTransform(Nexus.selectedObject);
  if (!transform) { showToast("Selected object transform is unavailable."); return; }
  const frames = ensureAnimation().keyframes[Nexus.selectedObject] ||= [];
  const key = { frame: Nexus.currentFrame, position: transform.position, rotation: transform.rotation, scale: transform.scale };
  const index = frames.findIndex(item => item.frame === Nexus.currentFrame);
  if (index >= 0) frames[index] = key; else frames.push(key);
  frames.sort((a, b) => a.frame - b.frame);
  renderKeyframeTrack(); saveCurrentProject(true);
  showToast(`Keyframe added at frame ${Nexus.currentFrame}.`);
}
function deleteKeyframe() {
  const animation = ensureAnimation();
  const frames = animation.keyframes[Nexus.selectedObject];
  if (!Array.isArray(frames)) { showToast("No keyframes for the selected object."); return; }
  const next = frames.filter(item => item.frame !== Nexus.currentFrame);
  if (next.length === frames.length) { showToast("There is no keyframe at this frame."); return; }
  if (next.length) animation.keyframes[Nexus.selectedObject] = next; else delete animation.keyframes[Nexus.selectedObject];
  renderKeyframeTrack(); saveCurrentProject(true); showToast(`Keyframe deleted from frame ${Nexus.currentFrame}.`);
}
function jumpKeyframe(direction) {
  const frames = selectedKeyframes().map(item => item.frame);
  const target = direction < 0 ? frames.filter(frame => frame < Nexus.currentFrame).pop() : frames.find(frame => frame > Nexus.currentFrame);
  if (target !== undefined) setFrame(target);
}
function updateTimeline() {
  $("timelineSlider").value = Nexus.currentFrame;
  $("currentFrame").textContent = "Frame " + Nexus.currentFrame;
  renderKeyframeTrack();
}
function setFrame(value) {
  Nexus.currentFrame = Math.max(1, Math.min(120, Number(value) || 1));
  applyAnimationAtFrame(Nexus.currentFrame);
  updateTimeline();
  if (Nexus.currentProject) Nexus.currentProject.timeline.current = Nexus.currentFrame;
}
function stopPlayback() {
  Nexus.isPlaying = false;
  if (Nexus.playTimer) { clearInterval(Nexus.playTimer); Nexus.playTimer = null; }
  const button = $("playAnimation"); if (button) button.textContent = "▶";
}
function togglePlayback() {
  if (Nexus.isPlaying) { stopPlayback(); return; }
  Nexus.isPlaying = true; $("playAnimation").textContent = "Ⅱ";
  const fps = Math.max(1, Math.min(60, Number(ensureAnimation().fps) || 24));
  Nexus.playTimer = setInterval(() => {
    const animation = ensureAnimation();
    const end = Number(animation.end) || 120;
    setFrame(Nexus.currentFrame >= end ? (Number(animation.start) || 1) : Nexus.currentFrame + 1);
  }, 1000 / fps);
}

/* =========================================
   MODEL IMPORT
========================================= */

function importModel(file) {
  if (!file) return;
  const extension = file.name.split(".").pop().toLowerCase();
  if (!['glb', 'gltf'].includes(extension)) {
    showToast("Phase 2 supports GLB and self-contained GLTF models.");
    return;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      if (!window.Nexus3D) throw new Error("3D engine is not ready");
      if (!Nexus.currentProject) {
        showToast("Create or open a project before importing a model.");
        return;
      }
      const id = makeId();
      await window.Nexus3D.loadModel(file.name, reader.result, id);
      const item = {
        id, name: file.name, type: 'GLTF', size: file.size,
        collectionId: Nexus.activeCollection || ensureCollections()[0]?.id || "collection_default",
        position: [0,0,0], rotation: [0,0,0], scale: [1,1,1],
        importedAt: new Date().toISOString()
      };
      Nexus.objects.push(item);
      Nexus.assets.push(item);
      Nexus.characters.push(item);
      Nexus.selectedObject = id;
      updateEditor(); saveCurrentProject(true);
      showToast(file.name + " imported into the 3D scene.");
    } catch (error) {
      console.error('Model import failed:', error);
      showToast("Model import failed: " + error.message);
    }
  };
  reader.onerror = () => showToast("Could not read model file.");
  reader.readAsArrayBuffer(file);
}

/* =========================================
   VIEWPORT CONTROLS
========================================= */

function toggleGrid() {
  Nexus.showGrid = !Nexus.showGrid;

  if (window.Nexus3D) window.Nexus3D.grid.visible = Nexus.showGrid;

  $("viewportGrid").style.color =
    Nexus.showGrid ? "var(--green)" : "var(--muted)";
}

function toggleMaximize() {
  const viewport = $("mainViewport");
  const panel = document.querySelector(".editor-layout");

  const maximized = viewport.classList.toggle("maximized");

  panel.style.gridTemplateColumns = maximized
    ? "0px minmax(0,1fr) 0px"
    : "";

  $("leftToolbar").style.display =
    maximized ? "none" : "";

  $("rightPanel").style.display =
    maximized ? "none" : "";

  $("viewportMaximize").textContent =
    maximized ? "⊙" : "⛶";
}

/* =========================================
   EVENT LISTENERS
========================================= */

function syncFxControls() {
  const fx = window.Nexus3D?.getSceneSettings?.().fx || {};
  const values = { fxBloom: "bloom", fxVignette: "vignette", fxSaturation: "saturation", fxContrast: "contrast", fxBrightness: "brightness", fxChromatic: "chromatic", fxGrain: "grain" };
  Object.entries(values).forEach(([id, key]) => {
    const input = $(id); if (!input) return;
    input.value = fx[key] ?? input.value;
    const output = input.parentElement.querySelector("output");
    if (output) output.textContent = Number(input.value).toFixed(2);
  });
  if ($("fxEnabled")) $("fxEnabled").checked = fx.enabled !== false;
}
function applyFxSettings(patch) {
  const current = window.Nexus3D?.getSceneSettings?.().fx || {};
  const next = window.Nexus3D?.setSceneSettings({ fx: { ...current, ...patch } });
  if (Nexus.currentProject && next) {
    Nexus.currentProject.settings ||= {};
    Nexus.currentProject.settings.scene = next;
    saveCurrentProject(true);
  }
  syncFxControls();
}

function syncRenderControls() {
  const settings = window.Nexus3D?.getSceneSettings?.().render || { width: 1920, height: 1080, samples: 4, transparent: false };
  const resolution = $("renderResolution");
  if (resolution) { const value = `${settings.width}x${settings.height}`; resolution.value = [...resolution.options].some(option => option.value === value) ? value : "1920x1080"; }
  if ($("renderSamples")) $("renderSamples").value = String(settings.samples ?? 4);
  if ($("renderTransparent")) $("renderTransparent").checked = !!settings.transparent;
  updateRenderSummary();
}
function updateRenderSummary() {
  const [width, height] = ($("renderResolution")?.value || "1920x1080").split("x").map(Number);
  const samples = Number($("renderSamples")?.value || 4);
  if ($("renderSummary")) $("renderSummary").textContent = `${width} × ${height} · ${samples ? `${samples}× MSAA` : "MSAA off"}`;
}
function saveRenderSettings() {
  const [width, height] = ($("renderResolution")?.value || "1920x1080").split("x").map(Number);
  const settings = { width, height, samples: Number($("renderSamples")?.value || 4), transparent: !!$("renderTransparent")?.checked };
  const next = window.Nexus3D?.setSceneSettings?.({ render: settings });
  if (Nexus.currentProject && next) { Nexus.currentProject.settings ||= {}; Nexus.currentProject.settings.scene = next; saveCurrentProject(true); }
  updateRenderSummary();
}
async function runHighQualityRender() {
  const button = $("renderHighQualityBtn"); const status = $("renderProgress");
  if (!button || !window.Nexus3D?.renderHighQuality) { showToast("Advanced renderer is not ready."); return; }
  button.disabled = true;
  try {
    saveRenderSettings(); if (status) status.textContent = "Preparing render…";
    await new Promise(resolve => requestAnimationFrame(() => resolve()));
    if (status) status.textContent = "Rendering high-resolution image…";
    const result = await window.Nexus3D.renderHighQuality(window.Nexus3D.getSceneSettings().render);
    if (status) status.textContent = `Encoding PNG · ${result.width} × ${result.height} · ${result.samples}× MSAA`;
    const filename = (Nexus.currentProject?.name || "NEXUS_Render") + `_${result.width}x${result.height}.png`;
    if (typeof window.NexusAndroid?.saveRenderImage === "function") window.NexusAndroid.saveRenderImage(result.dataUrl, filename);
    else { const link = document.createElement("a"); link.href = result.dataUrl; link.download = filename; link.click(); }
    if (status) status.textContent = `Render prepared · ${result.width} × ${result.height} · ${result.samples}× MSAA`;
    showToast("High-resolution PNG prepared for saving.");
  } catch (error) { console.error("High-resolution render failed", error); if (status) status.textContent = "Render failed: " + error.message; showToast("High-resolution render failed: " + error.message); }
  finally { button.disabled = false; }
}


/* =========================================
   PHASE 14 — ANIMATION RENDER QUEUE
========================================= */
let animationRenderCancelled = false;
let animationRenderBusy = false;
const animationDelay = ms => new Promise(resolve => setTimeout(resolve, ms));
function animationRenderRange() {
  const start = Math.max(1, Math.min(120, Number($("animationRenderStart")?.value) || 1));
  const end = Math.max(start, Math.min(120, Number($("animationRenderEnd")?.value) || start));
  const fps = Math.max(1, Math.min(60, Number($("animationRenderFps")?.value) || 24));
  return { start, end, fps };
}
function setAnimationRenderUI(busy, status = "Animation queue idle", progress = 0) {
  animationRenderBusy = busy;
  ["renderFrameSequenceBtn", "renderAnimationVideoBtn"].forEach(id => { if ($(id)) $(id).disabled = busy; });
  if ($("cancelAnimationRenderBtn")) $("cancelAnimationRenderBtn").disabled = !busy;
  if ($("animationRenderStatus")) $("animationRenderStatus").textContent = status;
  if ($("animationRenderProgressBar")) $("animationRenderProgressBar").style.width = `${Math.max(0, Math.min(100, progress))}%`;
}
function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  return (crc ^ -1) >>> 0;
}
function makeStoredZip(files) {
  const encoder = new TextEncoder(); const local = []; const central = []; let offset = 0;
  const u16 = value => [value & 255, (value >>> 8) & 255];
  const u32 = value => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255];
  for (const file of files) {
    const name = encoder.encode(file.name); const data = file.data; const crc = crc32(data);
    const header = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name]);
    local.push(header, data);
    const directory = new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    central.push(directory); offset += header.length + data.length;
  }
  const centralSize = central.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(centralSize), ...u32(offset), ...u16(0)]);
  return new Blob([...local, ...central, end], { type: "application/zip" });
}
async function dataUrlBytes(dataUrl) {
  const response = await fetch(dataUrl);
  return new Uint8Array(await response.arrayBuffer());
}
function saveAnimationBlob(blob, filename, mime) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not encode animation output"));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const nativeMethod = mime === "application/zip" ? window.NexusAndroid?.saveAnimationZip : window.NexusAndroid?.saveAnimationVideo;
      if (typeof nativeMethod === "function") { nativeMethod.call(window.NexusAndroid, dataUrl, filename); resolve(true); return; }
      const link = document.createElement("a"); link.href = dataUrl; link.download = filename; link.click(); resolve(true);
    };
    reader.readAsDataURL(blob);
  });
}
function captureTransformSnapshot() {
  const snapshot = {};
  for (const object of window.Nexus3D?.getObjects?.() || []) {
    const transform = window.Nexus3D.getTransform(object.userData?.nexusId || object.uuid);
    if (transform) snapshot[object.userData?.nexusId || object.uuid] = transform;
  }
  return snapshot;
}
function restoreTransformSnapshot(snapshot) {
  Object.entries(snapshot).forEach(([id, transform]) => window.Nexus3D?.applyAnimatedTransform?.(id, transform));
}
async function renderAnimationFrameSequence() {
  if (animationRenderBusy) return;
  if (!window.Nexus3D?.renderHighQuality) { showToast("High-resolution renderer is unavailable."); return; }
  const range = animationRenderRange(); const frameCount = range.end - range.start + 1;
  if (frameCount > 12) { showToast("For mobile memory safety, PNG ZIP export is limited to 12 frames. Use WebM for longer animations."); return; }
  if (!Object.keys(ensureAnimation().keyframes || {}).length) { showToast("Add animation keyframes before rendering the sequence."); return; }
  animationRenderCancelled = false; setAnimationRenderUI(true, "Preparing frame sequence…", 0);
  const oldFrame = Nexus.currentFrame; const snapshot = captureTransformSnapshot(); const files = [];
  try {
    const base = window.Nexus3D.getSceneSettings().render;
    const settings = { ...base, width: Math.min(1280, base.width), height: Math.min(720, base.height), samples: Math.min(2, base.samples || 0) };
    for (let frame = range.start; frame <= range.end; frame++) {
      if (animationRenderCancelled) throw new Error("Animation render cancelled");
      setFrame(frame); await animationDelay(25);
      const result = await window.Nexus3D.renderHighQuality(settings);
      files.push({ name: `frame_${String(frame).padStart(4, "0")}.png`, data: await dataUrlBytes(result.dataUrl) });
      setAnimationRenderUI(true, `Rendered frame ${frame} of ${range.end} · ${files.length}/${frameCount}`, files.length / frameCount * 85);
      await animationDelay(0);
    }
    const zip = makeStoredZip(files);
    const filename = `${(Nexus.currentProject?.name || "NEXUS_Animation").replace(/[^a-z0-9_-]/gi, "_")}_frames.zip`;
    await saveAnimationBlob(zip, filename, "application/zip");
    setAnimationRenderUI(false, `Saved ${files.length} PNG frames in ZIP · ${settings.width} × ${settings.height}`, 100);
    showToast("Animation PNG frame sequence prepared.");
  } catch (error) {
    setAnimationRenderUI(false, error.message, 0);
    if (!animationRenderCancelled) showToast("Frame sequence failed: " + error.message);
  } finally { restoreTransformSnapshot(snapshot); setFrame(oldFrame); }
}
async function renderAnimationVideo() {
  if (animationRenderBusy) return;
  const canvas = window.Nexus3D?.renderer?.domElement;
  if (!canvas?.captureStream || typeof MediaRecorder === "undefined") { showToast("WebM recording is not supported by this WebView."); return; }
  if (!Object.keys(ensureAnimation().keyframes || {}).length) { showToast("Add animation keyframes before recording."); return; }
  const range = animationRenderRange(); const oldFrame = Nexus.currentFrame; const snapshot = captureTransformSnapshot();
  animationRenderCancelled = false;
  let stream; let recorder; const chunks = [];
  try {
    stream = canvas.captureStream(range.fps);
    const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error("No supported WebM codec was found");
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    const stopped = new Promise((resolve, reject) => { recorder.onstop = resolve; recorder.onerror = event => reject(event.error || new Error("Video recorder failed")); });
    recorder.start(500); setAnimationRenderUI(true, "Recording animation…", 0);
    for (let frame = range.start; frame <= range.end; frame++) {
      if (animationRenderCancelled) break;
      setFrame(frame);
      setAnimationRenderUI(true, `Recording frame ${frame} of ${range.end}`, (frame - range.start + 1) / (range.end - range.start + 1) * 95);
      await animationDelay(1000 / range.fps);
    }
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    if (animationRenderCancelled) throw new Error("Animation recording cancelled");
    const blob = new Blob(chunks, { type: "video/webm" });
    const filename = `${(Nexus.currentProject?.name || "NEXUS_Animation").replace(/[^a-z0-9_-]/gi, "_")}.webm`;
    await saveAnimationBlob(blob, filename, "video/webm");
    setAnimationRenderUI(false, `WebM ready · ${range.end - range.start + 1} frames · ${range.fps} FPS · ${(blob.size / 1048576).toFixed(1)} MB`, 100);
    showToast("Animation WebM prepared for saving.");
  } catch (error) {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setAnimationRenderUI(false, error.message, 0); showToast("Animation video failed: " + error.message);
  } finally {
    stream?.getTracks().forEach(track => track.stop()); restoreTransformSnapshot(snapshot); setFrame(oldFrame);
  }
}

function bindEvents() {

  const objectModeBtn = $("objectModeBtn");
  const editModeBtn = $("editModeBtn");
  const setEditorMode = enabled => {
    if (enabled && !getSelectedObject()) { showToast("Select a mesh before entering Edit Mode."); return; }
    window.Nexus3D?.setEditMode(enabled);
    objectModeBtn.classList.toggle("active", !enabled);
    editModeBtn.classList.toggle("active", enabled);
    $("editorMode").textContent = enabled ? "EDIT MODE" : "OBJECT MODE";
    $("extrudeFaceBtn").disabled = !enabled;
    $("insetFaceBtn").disabled = !enabled;
    $("subdivideMeshBtn").disabled = !enabled;
    $("mirrorMeshBtn").disabled = !enabled;
  };
  objectModeBtn.addEventListener("click", () => setEditorMode(false));
  editModeBtn.addEventListener("click", () => setEditorMode(true));
  document.querySelectorAll("[data-selection-mode]").forEach(button => button.addEventListener("click", () => {
    window.Nexus3D?.setSelectionMode(button.dataset.selectionMode);
    document.querySelectorAll("[data-selection-mode]").forEach(item => item.classList.toggle("active", item === button));
  }));
  $("extrudeFaceBtn").addEventListener("click", () => {
    if (window.Nexus3D?.extrudeSelectedFace(.5)) { saveCurrentProject(true); showToast("Selected face extruded."); }
    else showToast("Select a face in Edit Mode first.");
  });
  $("applyTransformBtn").addEventListener("click", () => {
    if (window.Nexus3D?.applySelectedTransform()) { saveCurrentProject(true); showToast("Transform applied."); }
    else showToast("Select an object first.");
  });
  $("insetFaceBtn").addEventListener("click", () => {
    if (window.Nexus3D?.insetSelectedFace(.22)) { saveCurrentProject(true); showToast("Face inset created."); }
    else showToast("Select a face in Edit Mode first.");
  });
  $("subdivideMeshBtn").addEventListener("click", () => {
    if (window.Nexus3D?.subdivideSelectedMesh()) { saveCurrentProject(true); showToast("Mesh subdivided."); }
    else showToast("Select a mesh in Edit Mode first.");
  });
  $("mirrorMeshBtn").addEventListener("click", () => {
    if (window.Nexus3D?.mirrorSelectedMesh("x")) { saveCurrentProject(true); showToast("Mesh mirrored on X."); }
    else showToast("Select a mesh in Edit Mode first.");
  });
  $("smoothMeshBtn").addEventListener("click", () => {
    if (window.Nexus3D?.setShading("smooth")) { saveCurrentProject(true); showToast("Smooth shading enabled."); }
    else showToast("Select a mesh first.");
  });
  $("flatMeshBtn").addEventListener("click", () => {
    if (window.Nexus3D?.setShading("flat")) { saveCurrentProject(true); showToast("Flat shading enabled."); }
    else showToast("Select a mesh first.");
  });
  $("snapToggleBtn").addEventListener("click", event => {
    const enabled = window.Nexus3D?.setSnap(!event.currentTarget.classList.contains("active"));
    event.currentTarget.classList.toggle("active", !!enabled);
    event.currentTarget.textContent = enabled ? "Snap: On" : "Snap: Off";
    event.currentTarget.setAttribute("aria-pressed", String(!!enabled));
  });

  window.addEventListener("nexus:selection", event => {
    Nexus.selectedObject = event.detail?.id || null;
    renderKeyframeTrack();
    renderOutliner(); renderProperties();
  });
  window.addEventListener("nexus:material", () => {
    renderProperties();
  });
  window.addEventListener("nexus:modifiers", () => { renderProperties(); });
  window.addEventListener("nexus:transform", () => {
    const object = getSelectedObject();
    const transform = object && window.Nexus3D?.getTransform(object.id);
    if (object && transform) Object.assign(object, transform);
    renderProperties();
  });
  window.addEventListener("nexus:scenechange", () => {
    Nexus.objects = (window.Nexus3D?.getObjects() || []).map(o => ({
      id: o.userData.nexusId, name: o.name, type: o.userData.nexusType,
      position: o.position.toArray(), rotation: [o.rotation.x,o.rotation.y,o.rotation.z], scale: o.scale.toArray()
    }));
    Nexus.selectedObject = null; updateEditor(); saveCurrentProject(true);
  });

  $("newProjectBtn").addEventListener(
    "click", openProjectDialog
  );

  $("createProject").addEventListener(
    "click", createProject
  );

  $("closeProjectModal").addEventListener(
    "click", closeProjectDialog
  );

  $("cancelProject").addEventListener(
    "click", closeProjectDialog
  );

  $("projectModal").addEventListener("click", event => {
    if (event.target === $("projectModal")) {
      closeProjectDialog();
    }
  });

  $("newProjectName").addEventListener("keydown", event => {
    if (event.key === "Enter") createProject();
  });

  $("backHomeBtn").addEventListener(
    "click", () => showPage("home")
  );

  $("libraryBackBtn").addEventListener(
    "click", () => showPage("home")
  );

  $("settingsBackBtn").addEventListener(
    "click", () => showPage("home")
  );

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });

  $("mobileMenu").addEventListener("click", () => {
    $("topMenu").classList.toggle("open");
  });

  document.querySelectorAll("[data-menu]").forEach(button => {
    button.addEventListener("click", () => {
      handleMenu(button.dataset.menu);
    });
  });

  document.querySelectorAll(".tool[data-tool]").forEach(button => {
    button.addEventListener("click", () => {
      activateTool(button.dataset.tool);
    });
  });
  document.querySelectorAll("[data-primitive]").forEach(button => {
    button.addEventListener("click", () => addObject(button.dataset.primitive));
  });
  $("activeCollectionSelect").addEventListener("change", event => { Nexus.activeCollection = event.target.value; if (Nexus.currentProject) Nexus.currentProject.scene.activeCollection = Nexus.activeCollection; renderOutliner(); });
  $("addCollectionBtn").addEventListener("click", addCollection);
  $("renameCollectionBtn").addEventListener("click", renameActiveCollection);
  $("deleteCollectionBtn").addEventListener("click", deleteActiveCollection);
  $("moveToCollectionBtn").addEventListener("click", moveSelectedToActiveCollection);
  document.querySelectorAll("[data-asset-primitive]").forEach(button => button.addEventListener("click", () => addObject(button.dataset.assetPrimitive)));
  document.querySelectorAll("[data-material-preset]").forEach(button => button.addEventListener("click", () => applyMaterialPreset(button.dataset.materialPreset)));
  $("frameSelected").addEventListener("click", () => window.Nexus3D?.frameSelected());
  $("importModelBtn").addEventListener("click", () => $("modelFileInput").click());
  $("undoAction").addEventListener("click", () => {
    if (window.Nexus3D?.undo()) window.dispatchEvent(new Event("nexus:scenechange"));
  });
  $("redoAction").addEventListener("click", () => {
    if (window.Nexus3D?.redo()) window.dispatchEvent(new Event("nexus:scenechange"));
  });

  $("saveProjectBtn").addEventListener(
    "click", () => saveCurrentProject()
  );

  const fxInputs = { fxBloom: "bloom", fxVignette: "vignette", fxSaturation: "saturation", fxContrast: "contrast", fxBrightness: "brightness", fxChromatic: "chromatic", fxGrain: "grain" };
  Object.entries(fxInputs).forEach(([id, key]) => {
    const input = $(id); if (!input) return;
    input.addEventListener("input", () => {
      const output = input.parentElement.querySelector("output");
      if (output) output.textContent = Number(input.value).toFixed(2);
      applyFxSettings({ [key]: Number(input.value) });
    });
  });
  $("fxEnabled")?.addEventListener("change", event => applyFxSettings({ enabled: event.currentTarget.checked }));
  $("fxReset")?.addEventListener("click", () => {
    applyFxSettings({ enabled: true, bloom: 0, vignette: 0, saturation: 1, contrast: 1, brightness: 1, chromatic: 0, grain: 0 });
  });
  $("fxCinematic")?.addEventListener("click", () => {
    applyFxSettings({ enabled: true, bloom: 0.34, vignette: 0.38, saturation: 0.92, contrast: 1.12, brightness: 1.02, chromatic: 0.12, grain: 0.08 });
  });

  ["renderResolution", "renderSamples", "renderTransparent"].forEach(id => $(id)?.addEventListener("change", () => { saveRenderSettings(); updateRenderSummary(); }));
  $("renderHighQualityBtn")?.addEventListener("click", runHighQualityRender);
  $("renderFrameSequenceBtn")?.addEventListener("click", renderAnimationFrameSequence);
  $("renderAnimationVideoBtn")?.addEventListener("click", renderAnimationVideo);
  $("cancelAnimationRenderBtn")?.addEventListener("click", () => { animationRenderCancelled = true; if ($("animationRenderStatus")) $("animationRenderStatus").textContent = "Cancellation requested…"; });

  $("renderBtn").addEventListener("click", () => {
    try {
      if (!window.Nexus3D?.renderStill) throw new Error("3D renderer is not ready");
      const image = window.Nexus3D.renderStill();
      if (typeof window.NexusAndroid?.saveRenderImage === "function") {
        window.NexusAndroid.saveRenderImage(image, (Nexus.currentProject?.name || "NEXUS_Render") + ".png");
      } else {
        const link = document.createElement("a");
        link.href = image; link.download = (Nexus.currentProject?.name || "NEXUS_Render") + ".png";
        link.click();
      }
      showToast("Still render prepared. Choose where to save the PNG.");
    } catch (error) {
      console.error("Render export failed", error);
      showToast("Render export failed: " + error.message);
    }
  });

  $("openProjectBtn").addEventListener("click", () => {
    $("projectFileInput").click();
  });

  $("projectFileInput").addEventListener("change", event => {
    importProjectFile(event.target.files[0]);
    event.target.value = "";
  });

  $("importHomeBtn").addEventListener("click", () => {
    $("modelFileInput").click();
  });

  $("libraryImportBtn").addEventListener("click", () => {
    $("modelFileInput").click();
  });

  $("textureFileInput").addEventListener("change", event => {
    const file = event.target.files?.[0];
    const channel = event.target.dataset.textureChannel;
    event.target.value = "";
    if (!file || !channel) return;
    if (!file.type.startsWith("image/")) return showToast("Please choose an image texture.");
    if (file.size > 8 * 1024 * 1024) return showToast("Texture file must be 8 MB or smaller for mobile stability.");
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await window.Nexus3D?.setSelectedTexture(channel, String(reader.result));
        saveCurrentProject(true); renderProperties();
        showToast(channel[0].toUpperCase() + channel.slice(1) + " texture applied.");
      } catch (error) { console.error(error); showToast("Texture could not be loaded."); }
    };
    reader.onerror = () => showToast("Could not read the texture file.");
    reader.readAsDataURL(file);
  });

  $("modelFileInput").addEventListener("change", event => {
    importModel(event.target.files[0]);
    event.target.value = "";
  });

  $("saveProjectBtn").addEventListener("contextmenu", event => {
    event.preventDefault();
    exportCurrentProject();
  });

  $("timelineSlider").addEventListener("input", event => { setFrame(event.target.value); });
  $("insertKeyframe").addEventListener("click", insertKeyframe);
  $("deleteKeyframe").addEventListener("click", deleteKeyframe);
  $("previousKeyframe").addEventListener("click", () => jumpKeyframe(-1));
  $("nextKeyframe").addEventListener("click", () => jumpKeyframe(1));

  $("playAnimation").addEventListener(
    "click", togglePlayback
  );

  $("goStart").addEventListener("click", () => {
    stopPlayback();
    setFrame(1);
  });

  $("goEnd").addEventListener("click", () => {
    stopPlayback();
    setFrame(120);
  });

  $("viewportGrid").addEventListener("click", toggleGrid);

  $("viewportMaximize").addEventListener(
    "click", toggleMaximize
  );


  document.querySelectorAll(".panel-tab").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".panel-tab").forEach(tab => {
        tab.classList.remove("active");
      });

      document.querySelectorAll(".panel-content").forEach(panel => {
        panel.classList.remove("active");
      });

      button.classList.add("active");

      const target = button.dataset.panel === "outliner" ? "outlinerPanel"
        : button.dataset.panel === "assets" ? "assetsPanel"
        : button.dataset.panel === "fx" ? "fxPanel"
        : button.dataset.panel === "render" ? "renderPanel" : "propertiesPanel";

      $(target).classList.add("active");
      if (button.dataset.panel === "fx") syncFxControls();
      if (button.dataset.panel === "render") syncRenderControls();
    });
  });

  $("librarySearch").addEventListener("input", () => {
    if (["characters", "assets", "gallery"].includes(
      Nexus.currentPage
    )) {
      renderLibrary(Nexus.currentPage);
    }
  });

  $("performanceMode").addEventListener("change", event => {
    try {
      localStorage.setItem(
        STORAGE.settings,
        JSON.stringify({
          performance: event.target.value
        })
      );
      showToast("Performance preference saved.");
    } catch (error) {
      showToast("Could not save settings.");
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPlayback();
  });

  window.addEventListener("beforeunload", () => {
    if (Nexus.currentProject) {
      saveCurrentProject(true);
    }
  });
}

/* =========================================
   INITIALIZATION
========================================= */

function initializeNexus() {
  loadProjects();
  bindEvents();

  const savedSettings = safeParse(
    localStorage.getItem(STORAGE.settings), {}
  );

  if (savedSettings.performance) {
    $("performanceMode").value =
      savedSettings.performance;
  }

  updateTimeline();
  showPage("home");

  console.log(
    "HEMANTA 3D NEXUS Phase 1 initialized."
  );
}

document.addEventListener(
  "DOMContentLoaded",
  initializeNexus
);

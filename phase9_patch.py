from pathlib import Path
root=Path('/mnt/data/nexus_phase9_work/app/src/main/assets/studio')
html=root/'index.html'; s=html.read_text()
s=s.replace('<button class="panel-tab" data-panel="properties">Properties</button>', '<button class="panel-tab" data-panel="properties">Properties</button>\n        <button class="panel-tab" data-panel="assets">Assets</button>')
s=s.replace('''        <h3>Scene Collection</h3>
        <div class="outliner-item">▾ Scene</div>
        <div id="sceneObjects">''','''        <h3>Scene Collection</h3>
        <div class="nexus-collection-toolbar">
          <select id="activeCollectionSelect" aria-label="Active collection"></select>
          <button id="addCollectionBtn" type="button" title="Add collection">＋</button>
          <button id="renameCollectionBtn" type="button" title="Rename collection">✎</button>
          <button id="deleteCollectionBtn" type="button" title="Delete collection">−</button>
        </div>
        <div id="sceneObjects">''')
s=s.replace('''      <div class="panel-content" id="propertiesPanel">
        <h3>Properties</h3>
        <div class="property-empty">
          Select an object to view its properties.
        </div>
      </div>''','''      <div class="panel-content" id="propertiesPanel">
        <h3>Properties</h3>
        <div class="property-empty">Select an object to view its properties.</div>
      </div>

      <div class="panel-content" id="assetsPanel">
        <h3>Asset Browser</h3>
        <p class="nexus-panel-hint">Add starter meshes or apply material presets to the selected object.</p>
        <div class="nexus-asset-section"><strong>Primitives</strong>
          <div class="nexus-asset-grid">
            <button data-asset-primitive="Cube">▧<small>Cube</small></button>
            <button data-asset-primitive="Sphere">●<small>Sphere</small></button>
            <button data-asset-primitive="Cylinder">⬭<small>Cylinder</small></button>
            <button data-asset-primitive="Cone">▲<small>Cone</small></button>
            <button data-asset-primitive="Torus">◎<small>Torus</small></button>
            <button data-asset-primitive="Plane">▱<small>Plane</small></button>
          </div>
        </div>
        <div class="nexus-asset-section"><strong>Material Presets</strong>
          <div class="nexus-material-grid">
            <button data-material-preset="clay"><i class="swatch clay"></i>Clay</button>
            <button data-material-preset="metal"><i class="swatch metal"></i>Metal</button>
            <button data-material-preset="gold"><i class="swatch gold"></i>Gold</button>
            <button data-material-preset="plastic"><i class="swatch plastic"></i>Plastic</button>
            <button data-material-preset="rubber"><i class="swatch rubber"></i>Rubber</button>
            <button data-material-preset="glass"><i class="swatch glass"></i>Glass look</button>
          </div>
        </div>
      </div>''')
html.write_text(s)

app=root/'js/app.js'; s=app.read_text()
s=s.replace('''    scene: {
      objects: [],
      activeObject: null
    },''','''    scene: {
      objects: [],
      activeObject: null,
      collections: [{ id: "collection_default", name: "Collection" }],
      activeCollection: "collection_default"
    },''')
s=s.replace('''  Nexus.objects = Array.isArray(project.scene?.objects)
    ? project.scene.objects : [];

  Nexus.selectedObject''','''  Nexus.objects = Array.isArray(project.scene?.objects)
    ? project.scene.objects : [];
  project.scene ||= {};
  project.scene.collections = Array.isArray(project.scene.collections) && project.scene.collections.length
    ? project.scene.collections : [{ id: "collection_default", name: "Collection" }];
  project.scene.activeCollection ||= project.scene.collections[0].id;
  Nexus.objects.forEach(item => { item.collectionId ||= project.scene.activeCollection; });
  Nexus.activeCollection = project.scene.activeCollection;

  Nexus.selectedObject''')
s=s.replace('''  Nexus.currentProject.scene.objects = Nexus.objects;
  Nexus.currentProject.scene.activeObject = Nexus.selectedObject;''','''  Nexus.currentProject.scene.objects = Nexus.objects;
  Nexus.currentProject.scene.activeObject = Nexus.selectedObject;
  Nexus.currentProject.scene.collections = Nexus.currentProject.scene.collections || [{ id: "collection_default", name: "Collection" }];
  Nexus.currentProject.scene.activeCollection = Nexus.activeCollection || Nexus.currentProject.scene.collections[0].id;''')
s=s.replace('''  Nexus.objects = [];
  Nexus.selectedObject = null;''','''  Nexus.objects = [];
  Nexus.selectedObject = null;
  Nexus.currentProject.scene.collections = [{ id: "collection_default", name: "Collection" }];
  Nexus.currentProject.scene.activeCollection = "collection_default";
  Nexus.activeCollection = "collection_default";''')
# Add collection manager functions before renderOutliner
needle='function renderOutliner() {'
insert=r'''function ensureCollections() {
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
    glass: { color: "#8bc9e8", roughness: .08, metalness: .02 }
  };
  const preset = presets[name];
  if (!preset || !window.Nexus3D?.setSelectedMaterial(preset)) return showToast("Material could not be applied.");
  saveCurrentProject(true); renderProperties(); showToast(name[0].toUpperCase() + name.slice(1) + " material applied.");
}

'''
s=s.replace(needle,insert+needle)
# replace outliner rendering with grouped collections function
start=s.index('function renderOutliner() {')
end=s.index('\nfunction getSelectedObject()', start)
new=r'''function renderOutliner() {
  const container = $("sceneObjects");
  container.replaceChildren();
  if (!Nexus.currentProject) { container.textContent = "Open a project to manage the scene."; return; }
  const collections = ensureCollections();
  renderCollectionControls();
  collections.forEach(collection => {
    const group = document.createElement("section"); group.className = "nexus-collection-group";
    const heading = document.createElement("div"); heading.className = "nexus-collection-heading";
    const title = document.createElement("span"); title.textContent = "▾ " + collection.name;
    const count = document.createElement("small");
    const members = Nexus.objects.filter(object => object.collectionId === collection.id);
    count.textContent = String(members.length);
    heading.append(title, count); group.appendChild(heading);
    if (!members.length) { const empty = document.createElement("div"); empty.className = "nexus-collection-empty"; empty.textContent = "Empty collection"; group.appendChild(empty); }
    members.forEach(object => {
      const row = document.createElement("div"); row.className = "nexus-outliner-row"; row.dataset.objectId = object.id;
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
'''
s=s[:start]+new+s[end:]
# assign collection to new objects
s=s.replace('''    visible: true,
    locked: false
  };

  Nexus.objects.push(object);''','''    visible: true,
    locked: false,
    collectionId: Nexus.activeCollection || ensureCollections()[0]?.id || "collection_default"
  };

  Nexus.objects.push(object);''')
# collection select events and assets
needle='''  $("frameSelected").addEventListener("click", () => window.Nexus3D?.frameSelected());'''
rep='''  $("activeCollectionSelect").addEventListener("change", event => { Nexus.activeCollection = event.target.value; if (Nexus.currentProject) Nexus.currentProject.scene.activeCollection = Nexus.activeCollection; renderOutliner(); });
  $("addCollectionBtn").addEventListener("click", addCollection);
  $("renameCollectionBtn").addEventListener("click", renameActiveCollection);
  $("deleteCollectionBtn").addEventListener("click", deleteActiveCollection);
  document.querySelectorAll("[data-asset-primitive]").forEach(button => button.addEventListener("click", () => addObject(button.dataset.assetPrimitive)));
  document.querySelectorAll("[data-material-preset]").forEach(button => button.addEventListener("click", () => applyMaterialPreset(button.dataset.materialPreset)));
  $("frameSelected").addEventListener("click", () => window.Nexus3D?.frameSelected());'''
s=s.replace(needle,rep)
# handle panel tabs supports assets existing handler? inspect pattern and add fallback
# Ensure imported models collectionId when metadata push. inspect import around line
s=s.replace('''      type: "GLTF",
      position: [0, 0, 0],''','''      type: "GLTF",
      collectionId: Nexus.activeCollection || ensureCollections()[0]?.id || "collection_default",
      position: [0, 0, 0],''')
app.write_text(s)

css=root/'css/style.css'; c=css.read_text(); c += r'''

/* PHASE 9 — professional scene collections and asset browser */
.nexus-collection-toolbar{display:grid;grid-template-columns:minmax(0,1fr) 30px 30px 30px;gap:4px;margin:8px 0 10px;}
.nexus-collection-toolbar select{width:100%;padding:6px 7px;font-size:10px;}
.nexus-collection-toolbar button{height:29px;border:1px solid var(--border);border-radius:5px;background:var(--surface3);font-weight:700;}
.nexus-collection-group{margin:7px 0 11px;padding:5px 4px 6px;border:1px solid #303746;border-radius:7px;background:#151923;}
.nexus-collection-heading{display:flex;align-items:center;justify-content:space-between;padding:4px 6px 6px;color:#d7dbea;font-size:11px;font-weight:700;}
.nexus-collection-heading small{color:var(--muted);font-weight:500;}
.nexus-collection-empty{padding:7px 10px;color:#697386;font-size:10px;font-style:italic;}
.nexus-panel-hint{margin:5px 0 12px;color:var(--muted);font-size:10px;line-height:1.5;}
.nexus-asset-section{margin:12px 0;padding:10px;border:1px solid var(--border);border-radius:8px;background:#151923;}
.nexus-asset-section>strong{display:block;margin-bottom:9px;font-size:11px;color:#d9deeb;}
.nexus-asset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;}
.nexus-asset-grid button{min-height:57px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:1px solid #343c4d;border-radius:6px;background:#202635;color:#c9d0df;font-size:19px;}
.nexus-asset-grid button small{font-size:9px;color:#aab3c5;}
.nexus-asset-grid button:active,.nexus-material-grid button:active{border-color:var(--accent);background:#51439c55;}
.nexus-material-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
.nexus-material-grid button{display:flex;align-items:center;gap:7px;padding:8px 7px;border:1px solid #343c4d;border-radius:6px;background:#202635;text-align:left;font-size:10px;}
.swatch{width:18px;height:18px;display:block;flex:none;border-radius:50%;border:1px solid #ffffff44;}
.swatch.clay{background:#b66b52}.swatch.metal{background:linear-gradient(135deg,#d7e0ec,#59677a)}.swatch.gold{background:linear-gradient(135deg,#ffe08a,#987022)}.swatch.plastic{background:#5b8ee8}.swatch.rubber{background:#292d36}.swatch.glass{background:linear-gradient(135deg,#b8efff88,#367eaa)}
@media(max-width:760px){.nexus-collection-toolbar{grid-template-columns:minmax(0,1fr) 28px 28px 28px}.nexus-asset-section{padding:7px}.nexus-asset-grid button{min-height:49px}}
'''
css.write_text(c)

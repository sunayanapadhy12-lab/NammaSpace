/**
 * main.js — Namma Space entry point
 *
 * Wires up:
 *  - Three.js viewer  (viewer.js)
 *  - GLB / glTF model loader  (loader.js)
 *  - Sidebar controls (wireframe, grid, axes, shadows, camera presets)
 *  - Info panel live updates (FPS, camera, geometry counts)
 *  - Load Model button with real file parsing, loading overlay, error display
 *  - Fullscreen toggle
 */

import './style.css'
import { createViewer } from './viewer.js'
import { loadGLTF } from './loader.js'
import { POIManager } from './poi.js'
import { NavGridPathfinder } from './pathfinding.js'

// ── Bootstrap ──────────────────────────────────────────────
const canvas = document.getElementById('viewport')
const viewer = createViewer(canvas)

// ── Sidebar toggles ────────────────────────────────────────
function bindToggle(id, fn) {
  const el = document.getElementById(id)
  if (!el) return
  el.addEventListener('change', () => fn(el.checked))
}

bindToggle('toggle-wireframe', v => viewer.setWireframe(v))
bindToggle('toggle-grid', v => viewer.setGrid(v))
bindToggle('toggle-axes', v => viewer.setAxes(v))
bindToggle('toggle-shadows', v => viewer.setShadows(v))

// Apply initial states
viewer.setGrid(true)
viewer.setShadows(false)

// ── Camera preset buttons ──────────────────────────────────
document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
  viewer.setFreeRoam?.(false)
  viewer.resetCamera()
})
document.getElementById('btn-top-view')?.addEventListener('click', () => {
  viewer.setFreeRoam?.(false)
  viewer.topView()
})
document.getElementById('btn-front-view')?.addEventListener('click', () => {
  viewer.setFreeRoam?.(false)
  viewer.frontView()
})

// ── Free Roam controls ─────────────────────────────────────
const toggleRoam = document.getElementById('toggle-free-roam')
const btnExitRoam = document.getElementById('btn-exit-roam')
const btnExitRoamSidebar = document.getElementById('btn-exit-roam-sidebar')

function exitFreeRoam() {
  viewer.setFreeRoam?.(false)
}

toggleRoam?.addEventListener('change', () => {
  viewer.setFreeRoam?.(toggleRoam.checked)
})

btnExitRoam?.addEventListener('click', exitFreeRoam)
btnExitRoamSidebar?.addEventListener('click', exitFreeRoam)

viewer.onFreeRoamChange?.(active => {
  if (toggleRoam) toggleRoam.checked = active
  if (btnExitRoam) btnExitRoam.style.display = active ? 'block' : 'none'
  if (btnExitRoamSidebar) btnExitRoamSidebar.style.display = active ? 'block' : 'none'

  const controlsHint = document.getElementById('controls-hint')
  if (controlsHint) {
    if (active) {
      controlsHint.innerHTML = `
        <span>⌨ WASD / Arrows: Move</span>
        <span>🖱 Mouse: Look</span>
        <span>Esc: Exit Free Roam</span>
      `
    } else {
      controlsHint.innerHTML = `
        <span>🖱 Drag: Orbit</span>
        <span>🖱 Right-drag / Shift+drag: Pan</span>
        <span>🖱 Scroll: Zoom</span>
      `
    }
  }
})

// ── Loading overlay helpers ────────────────────────────────
const overlay = document.getElementById('loading-overlay')
const overlayMsg = document.getElementById('loading-msg')
const overlayErr = document.getElementById('loading-error')
const overlayErrText = document.getElementById('loading-error-text')
const btnErrClose = document.getElementById('btn-error-close')

function showLoading(filename) {
  if (!overlay) return
  if (overlayMsg) overlayMsg.textContent = `Parsing ${filename}…`
  if (overlayErr) overlayErr.classList.add('hidden')
  overlay.classList.remove('hidden')
  overlay.classList.add('visible')
}

function hideLoading() {
  if (!overlay) return
  overlay.classList.remove('visible')
  // Wait for the CSS transition, then hide completely
  overlay.addEventListener('transitionend', () => overlay.classList.add('hidden'), { once: true })
}

function showError(message) {
  if (!overlay) { alert(message); return }
  if (overlayMsg) overlayMsg.textContent = ''
  if (overlayErrText) overlayErrText.textContent = message
  if (overlayErr) overlayErr.classList.remove('hidden')
  overlay.classList.remove('hidden')
  overlay.classList.add('visible')
}

btnErrClose?.addEventListener('click', hideLoading)

// ── Info panel updaters ────────────────────────────────────
const elStatus = document.getElementById('status-text')
const elModel = document.getElementById('info-model')
const elVerts = document.getElementById('info-verts')
const elTris = document.getElementById('info-tris')
const elFPS = document.getElementById('info-fps')
const elCamPos = document.getElementById('info-campos')
const elCamTarget = document.getElementById('info-camtarget')
const demoBadge = document.getElementById('demo-badge')

function setInfoDemo() {
  if (elStatus) { elStatus.textContent = 'Demo Mode'; elStatus.className = 'info-value status-demo' }
  if (elModel) elModel.textContent = 'placeholder_room.js'
  if (demoBadge) demoBadge.hidden = false
  updateGeoCounts()
}

function setInfoLoaded(filename) {
  if (elStatus) { elStatus.textContent = 'Scan Loaded'; elStatus.className = 'info-value status-loaded' }
  if (elModel) elModel.textContent = filename
  if (demoBadge) demoBadge.hidden = true
  updateGeoCounts()
}

function updateGeoCounts() {
  const { verts, tris } = viewer.getGeometryCounts()
  if (elVerts) elVerts.textContent = verts.toLocaleString()
  if (elTris) elTris.textContent = tris.toLocaleString()
}

// ── Scan layer badge helpers ───────────────────────────────
const scanBadge = document.querySelector('#layer-scan .layer-badge')

function setScanBadge(text, empty = false) {
  if (!scanBadge) return
  scanBadge.textContent = text
  if (empty) scanBadge.classList.add('empty')
  else scanBadge.classList.remove('empty')
}

// ── Scene selection ────────────────────────────────────────
let currentModelName = null

function selectScene(layer) {
  if (viewer.hasModel()) {
    viewer.setScene('scan')
  } else {
    viewer.setScene(layer)
  }

  const layerItems = document.querySelectorAll('#layer-list .layer-item')
  layerItems.forEach(item => {
    item.classList.toggle('active', item.dataset.layer === layer)
  })

  if (viewer.hasModel()) {
    setInfoLoaded(currentModelName || 'namma_room.glb')
  } else {
    setInfoDemo()
  }
}

const layerItems = document.querySelectorAll('#layer-list .layer-item')
layerItems.forEach(item => {
  item.addEventListener('click', () => {
    const layer = item.dataset.layer
    if (layer) {
      selectScene(layer)
    }
  })
})

// ── Load Model — actual file parsing ──────────────────────
const fileInput = document.querySelector(
  'input[type="file"]#file-input'
)

const btnUnload = document.getElementById('btn-unload')

function triggerLoad() { fileInput?.click() }

document.getElementById('btn-load')?.addEventListener('click', triggerLoad)
document.getElementById('btn-load-empty')?.addEventListener('click', triggerLoad)

btnUnload?.addEventListener('click', () => {
  activeLoadToken++
  viewer.setFreeRoam?.(false)
  viewer.unloadModel()
  currentModelName = null
  setActiveSwitcher(null)
  if (btnUnload) btnUnload.style.display = 'none'
  setScanBadge('not loaded', true)
  selectScene('room')
})

fileInput?.addEventListener('change', async () => {
  const file = fileInput.files[0]
  if (!file) return
  fileInput.value = ''   // reset so the same file can be re-selected

  const token = ++activeLoadToken
  viewer.setFreeRoam?.(false)
  showLoading(file.name)

  try {
    const modelRoot = await loadGLTF(file)
    if (token !== activeLoadToken) return

    // Hand the model root to the viewer — it hides the demo room and auto-frames
    viewer.loadModel(modelRoot, file.name)
    currentModelName = file.name
    setActiveSwitcher(null)
    syncModelTools(file.name)

    hideLoading()
    setScanBadge(file.name, false)
    if (btnUnload) btnUnload.style.display = ''
    selectScene('scan')

    // Show a non-blocking status note in console (no alert)
    console.info(
      `[NammaSpace] Loaded scan: ${file.name}. ` +
      `This is a real model from your reconstruction pipeline.`
    )
  } catch (err) {
    if (token !== activeLoadToken) return
    // Show the structured error message inside the overlay
    showError(err.message)

    // If an error occurred before or after the model was partially inserted,
    // fall back to demo mode so the viewer is never left blank
    if (!viewer.hasModel()) {
      currentModelName = null
      setScanBadge('not loaded', true)
      selectScene('room')
    }
  }
})

// ── Built-in Round 1 / Round 2 Model Switcher ──────────────
const MODELS = {
  round1: { url: '/models/namma_room.glb', filename: 'namma_room.glb' },
  round2: { url: '/models/round2_room.glb', filename: 'round2_room.glb' },
  round2_cloud: { url: '/models/round2_dense_cloud.glb', filename: 'round2_dense_cloud.glb' },
}

const switcherButtons = document.querySelectorAll('.btn-switcher[data-model]')
let activeLoadToken = 0

function setActiveSwitcher(modelKey) {
  switcherButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.model === modelKey)
  })
}

async function loadBuiltInModel(modelKey) {
  const entry = MODELS[modelKey]
  if (!entry) return
  if (currentModelName === entry.filename && viewer.hasModel()) return

  const token = ++activeLoadToken
  viewer.setFreeRoam?.(false)
  setActiveSwitcher(modelKey)
  showLoading(entry.filename)

  try {
    const res = await fetch(entry.url)
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${entry.url}`)

    const buf = await res.arrayBuffer()
    if (token !== activeLoadToken) return

    const file = new File([buf], entry.filename, { type: 'model/gltf-binary' })
    const root = await loadGLTF(file)
    if (token !== activeLoadToken) return

    viewer.loadModel(root, entry.filename)
    currentModelName = entry.filename
    syncModelTools(entry.filename)

    hideLoading()
    setScanBadge(entry.filename, false)
    if (btnUnload) btnUnload.style.display = ''
    selectScene('scan')

    console.info(`[NammaSpace] Loaded ${modelKey}: ${entry.filename}`)
  } catch (e) {
    if (token !== activeLoadToken) return
    console.error(`[NammaSpace] Failed to load ${entry.filename}:`, e)
    showError(e.message)
    if (!viewer.hasModel()) {
      currentModelName = null
      setActiveSwitcher(null)
      setScanBadge('not loaded', true)
      selectScene('room')
    }
  }
}

switcherButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    loadBuiltInModel(btn.dataset.model)
  })
})

selectScene('room')
setScanBadge('not loaded', true)

const urlModel = new URLSearchParams(window.location.search).get('model')
const initialModel = MODELS[urlModel] ? urlModel : 'round2_cloud'

// ── Manual POI Tagging, Search & A* Pathfinding ────────────
const poiManager = new POIManager()
const pathfinder = new NavGridPathfinder(44)

const elPoiName = document.getElementById('poi-name')
const elPoiCategory = document.getElementById('poi-category')
const btnAddPoi = document.getElementById('btn-add-poi')
const elPoiSearch = document.getElementById('poi-search')
const elPoiList = document.getElementById('poi-list')
const btnAddObstacle = document.getElementById('btn-add-obstacle')
const btnClearObstacles = document.getElementById('btn-clear-obstacles')
const btnWalkPath = document.getElementById('btn-walk-path')
const btnClearPath = document.getElementById('btn-clear-path')
const elNavStatus = document.getElementById('nav-status')

let placementMode = null // null | 'poi' | 'obstacle'
let activePath = null
let activeTargetPoiId = null

function setPlacementMode(mode) {
  placementMode = placementMode === mode ? null : mode
  btnAddPoi?.classList.toggle('btn-active-mode', placementMode === 'poi')
  btnAddObstacle?.classList.toggle('btn-active-mode', placementMode === 'obstacle')
  canvas.style.cursor = placementMode ? 'crosshair' : ''
  if (placementMode === 'poi' && elNavStatus) {
    elNavStatus.textContent = 'Click on the 3D scan to place a manual POI.'
  } else if (placementMode === 'obstacle' && elNavStatus) {
    elNavStatus.textContent = 'Click on the 3D scan to place a manual obstacle.'
  }
}

function updatePathUI(pathRes, targetName = '') {
  activePath = pathRes
  if (pathRes && pathRes.points?.length >= 2) {
    viewer.setPathPoints(pathRes.points)
    if (btnWalkPath) btnWalkPath.disabled = false
    if (elNavStatus) {
      elNavStatus.textContent = `A* path to "${targetName}": ${pathRes.distance.toFixed(2)} units (${pathRes.cells} steps).`
    }
  } else {
    viewer.setPathPoints([])
    if (btnWalkPath) btnWalkPath.disabled = true
  }
}

function renderPOIList() {
  if (!elPoiList) return
  const query = elPoiSearch?.value || ''
  const items = poiManager.search(query)
  elPoiList.innerHTML = ''
  if (items.length === 0) {
    const empty = document.createElement('li')
    empty.className = 'nav-status'
    empty.textContent = poiManager.pois.length === 0 ? 'No POIs tagged yet.' : 'No matching POIs.'
    elPoiList.appendChild(empty)
    return
  }

  for (const poi of items) {
    const li = document.createElement('li')
    li.className = 'poi-item'

    const info = document.createElement('div')
    info.className = 'poi-item-info'
    info.title = 'Focus camera on POI'
    info.innerHTML = `<div class="poi-item-name"></div><div class="poi-item-cat"></div>`
    info.querySelector('.poi-item-name').textContent = poi.name
    info.querySelector('.poi-item-cat').textContent = poi.category
    info.addEventListener('click', () => viewer.focusPoint(poi.position))

    const actions = document.createElement('div')
    actions.className = 'poi-item-actions'

    const btnPath = document.createElement('button')
    btnPath.className = 'poi-mini-btn'
    btnPath.textContent = 'Path'
    btnPath.title = 'Compute A* path from camera to this POI'
    btnPath.addEventListener('click', () => {
      activeTargetPoiId = poi.id
      const startPos = viewer.getStats().camPos
      const res = pathfinder.findPath(startPos, poi.position)
      if (!res) {
        updatePathUI(null)
        if (elNavStatus) elNavStatus.textContent = `No obstacle-free A* path to "${poi.name}".`
      } else {
        updatePathUI(res, poi.name)
      }
    })

    const btnDel = document.createElement('button')
    btnDel.className = 'poi-mini-btn'
    btnDel.textContent = '✕'
    btnDel.title = 'Delete POI'
    btnDel.addEventListener('click', () => {
      poiManager.remove(poi.id)
      viewer.setPOIMarkers(poiManager.pois)
      if (activeTargetPoiId === poi.id) {
        activeTargetPoiId = null
        updatePathUI(null)
      }
      renderPOIList()
    })

    actions.appendChild(btnPath)
    actions.appendChild(btnDel)
    li.appendChild(info)
    li.appendChild(actions)
    elPoiList.appendChild(li)
  }
}

function syncModelTools(modelName) {
  setPlacementMode(null)
  activeTargetPoiId = null
  updatePathUI(null)
  poiManager.setModel(modelName)
  pathfinder.setModel(modelName)
  pathfinder.buildFromObject(viewer.getLoadedModel())
  viewer.setPOIMarkers(poiManager.pois)
  viewer.setManualObstacles(pathfinder.manualObstacles)
  renderPOIList()
  if (elNavStatus) {
    const obsCount = pathfinder.manualObstacles.length
    elNavStatus.textContent = `Nav grid ready (${pathfinder.gridSize}×${pathfinder.gridSize}, ${obsCount} manual obstacle${obsCount === 1 ? '' : 's'}).`
  }
}

btnAddPoi?.addEventListener('click', () => setPlacementMode('poi'))
btnAddObstacle?.addEventListener('click', () => setPlacementMode('obstacle'))
elPoiSearch?.addEventListener('input', renderPOIList)

btnClearObstacles?.addEventListener('click', () => {
  pathfinder.clearManualObstacles()
  viewer.setManualObstacles([])
  if (activeTargetPoiId) {
    const poi = poiManager.getById(activeTargetPoiId)
    if (poi) updatePathUI(pathfinder.findPath(viewer.getStats().camPos, poi.position), poi.name)
  } else if (elNavStatus) {
    elNavStatus.textContent = 'Manual obstacles cleared.'
  }
})

btnClearPath?.addEventListener('click', () => {
  activeTargetPoiId = null
  updatePathUI(null)
  if (elNavStatus) elNavStatus.textContent = 'Path cleared.'
})

btnWalkPath?.addEventListener('click', () => {
  if (!activePath?.points?.length) return
  if (elNavStatus) elNavStatus.textContent = 'Walking along A* path...'
  viewer.walkPath(activePath.points, () => {
    if (elNavStatus) elNavStatus.textContent = 'Arrived at destination POI.'
  })
})

viewer.onCanvasClick((clientX, clientY) => {
  if (!placementMode) return
  const pt = viewer.pickSurfacePoint(clientX, clientY)
  if (!pt) {
    if (elNavStatus) elNavStatus.textContent = 'No surface/point hit — click directly on the scan.'
    return
  }

  if (placementMode === 'poi') {
    const fallback = `POI #${poiManager.pois.length + 1}`
    const name = elPoiName?.value.trim() || fallback
    const category = elPoiCategory?.value || 'Landmark'
    const added = poiManager.add({ name, category, position: pt })
    if (added) {
      if (elPoiName) elPoiName.value = ''
      viewer.setPOIMarkers(poiManager.pois)
      renderPOIList()
      if (elNavStatus) elNavStatus.textContent = `Tagged manual POI "${added.name}" (${added.category}).`
    }
    setPlacementMode(null)
  } else if (placementMode === 'obstacle') {
    pathfinder.addManualObstacle({ x: pt.x, y: pt.y, z: pt.z, radius: 0.45 })
    viewer.setManualObstacles(pathfinder.manualObstacles)
    if (activeTargetPoiId) {
      const poi = poiManager.getById(activeTargetPoiId)
      if (poi) updatePathUI(pathfinder.findPath(viewer.getStats().camPos, poi.position), poi.name)
    } else if (elNavStatus) {
      elNavStatus.textContent = `Added manual obstacle (${pathfinder.manualObstacles.length} total).`
    }
    setPlacementMode(null)
  }
})

loadBuiltInModel(initialModel)

// Demo badge: hidden = false initially (demo mode is default) ──
// ── Fullscreen ─────────────────────────────────────────────
const btnFS = document.getElementById('btn-fullscreen')
const iconFS = document.getElementById('icon-fullscreen')

const ICON_ENTER = `<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>`
const ICON_EXIT = `<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 0 2-2h3M3 16h3a2 2 0 0 0 2 2v3"/>`

btnFS?.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => { })
  } else {
    document.exitFullscreen().catch(() => { })
  }
})

document.addEventListener('fullscreenchange', () => {
  const inFS = !!document.fullscreenElement
  if (iconFS) iconFS.innerHTML = inFS ? ICON_EXIT : ICON_ENTER
})

// ── Live info panel — FPS + camera every 500 ms ───────────
function fmt3(v) {
  return `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`
}

setInterval(() => {
  const stats = viewer.getStats()
  if (elFPS) elFPS.textContent = stats.fps + ' fps'
  if (elCamPos) elCamPos.textContent = fmt3(stats.camPos)
  if (elCamTarget) elCamTarget.textContent = fmt3(stats.camTarget)
}, 500)



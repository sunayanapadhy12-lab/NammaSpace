/**
 * poi.js — Manual Point-of-Interest (POI) Tagging & Search Index
 *
 * All POIs are manually tagged by the user via 3D raycasting on the loaded
 * model (not AI-detected). Persisted per-model in browser localStorage.
 */

const STORAGE_PREFIX = 'nammaspace_pois_v1_'

export const POI_CATEGORIES = [
  'Furniture',
  'Door / Exit',
  'Storage',
  'Workspace',
  'Landmark',
  'Other',
]

export class POIManager {
  constructor() {
    this.modelKey = 'default'
    this.pois = []
  }

  setModel(modelName) {
    this.modelKey = modelName || 'default'
    this.load()
  }

  _storageKey() {
    return STORAGE_PREFIX + this.modelKey
  }

  load() {
    try {
      const raw = localStorage.getItem(this._storageKey())
      const parsed = raw ? JSON.parse(raw) : []
      this.pois = Array.isArray(parsed) ? parsed : []
    } catch {
      this.pois = []
    }
    return this.pois
  }

  save() {
    try {
      localStorage.setItem(this._storageKey(), JSON.stringify(this.pois))
    } catch {
      // Ignore storage quota errors
    }
  }

  add({ name, category = 'Landmark', position }) {
    const cleanName = String(name || '').trim()
    if (!cleanName) return null
    const poi = {
      id: `poi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      category,
      position: {
        x: Number(position.x),
        y: Number(position.y),
        z: Number(position.z),
      },
      source: 'manual',
      createdAt: new Date().toISOString(),
    }
    this.pois.push(poi)
    this.save()
    return poi
  }

  remove(id) {
    this.pois = this.pois.filter(p => p.id !== id)
    this.save()
  }

  clear() {
    this.pois = []
    this.save()
  }

  getById(id) {
    return this.pois.find(p => p.id === id) || null
  }

  /**
   * Search POIs by name or category (case-insensitive substring match).
   */
  search(query = '', categoryFilter = 'All') {
    const q = String(query).trim().toLowerCase()
    return this.pois.filter(p => {
      const catOk = categoryFilter === 'All' || p.category === categoryFilter
      if (!catOk) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      )
    })
  }
}


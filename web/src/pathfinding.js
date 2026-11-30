/**
 * pathfinding.js — Explicit 2D Occupancy Grid & A* Pathfinding
 *
 * Builds an explicit 2D XZ navigation grid over the loaded model's bounding
 * box, combining:
 *   1. Geometry-occupied cells (sampled from 3D vertices/points in the
 *      mid-height obstacle band above the floor), and
 *   2. Explicit manual obstacles placed by the user.
 *
 * Runs 8-directional A* search with diagonal corner-cutting prevention.
 */

const OBS_STORAGE_PREFIX = 'nammaspace_obstacles_v1_'

export class NavGridPathfinder {
  constructor(gridSize = 44) {
    this.gridSize = gridSize
    this.modelKey = 'default'
    this.bounds = null // { minX, maxX, minZ, maxZ, floorY, minY, maxY }
    this.geoOccupied = new Uint8Array(gridSize * gridSize)
    this.occupied = new Uint8Array(gridSize * gridSize)
    this.manualObstacles = [] // [{ id, x, y, z, radius }]
  }

  setModel(modelName) {
    this.modelKey = modelName || 'default'
    this._loadManualObstacles()
  }

  _storageKey() {
    return OBS_STORAGE_PREFIX + this.modelKey
  }

  _loadManualObstacles() {
    try {
      const raw = localStorage.getItem(this._storageKey())
      const parsed = raw ? JSON.parse(raw) : []
      this.manualObstacles = Array.isArray(parsed) ? parsed : []
    } catch {
      this.manualObstacles = []
    }
  }

  _saveManualObstacles() {
    try {
      localStorage.setItem(this._storageKey(), JSON.stringify(this.manualObstacles))
    } catch {
      // Ignore storage errors
    }
  }

  addManualObstacle({ x, y, z, radius = 0.45 }) {
    const obs = {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: Number(x),
      y: Number(y),
      z: Number(z),
      radius: Number(radius),
    }
    this.manualObstacles.push(obs)
    this._saveManualObstacles()
    this._rebuildCombinedGrid()
    return obs
  }

  clearManualObstacles() {
    this.manualObstacles = []
    this._saveManualObstacles()
    this._rebuildCombinedGrid()
  }

  /**
   * Build the 2D XZ occupancy grid from the loaded THREE.Object3D's vertices.
   */
  buildFromObject(object3D) {
    const N = this.gridSize
    this.geoOccupied.fill(0)
    this.occupied.fill(0)
    this.bounds = null

    if (!object3D) return

    object3D.updateMatrixWorld(true)
    const ptsX = []
    const ptsY = []
    const ptsZ = []

    object3D.traverse(obj => {
      if (!obj.isMesh && !obj.isPoints) return
      const pos = obj.geometry?.attributes?.position
      if (!pos) return
      const stride = pos.count > 120000 ? Math.ceil(pos.count / 120000) : 1
      const m = obj.matrixWorld.elements
      for (let i = 0; i < pos.count; i += stride) {
        const lx = pos.getX(i)
        const ly = pos.getY(i)
        const lz = pos.getZ(i)
        const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12]
        const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13]
        const wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14]
        ptsX.push(wx)
        ptsY.push(wy)
        ptsZ.push(wz)
      }
    })

    if (ptsX.length === 0) return

    // Use 2nd-98th percentiles for robust room bounds without outlier spikes
    const sortedX = [...ptsX].sort((a, b) => a - b)
    const sortedY = [...ptsY].sort((a, b) => a - b)
    const sortedZ = [...ptsZ].sort((a, b) => a - b)
    const lo = Math.floor(ptsX.length * 0.02)
    const hi = Math.min(ptsX.length - 1, Math.floor(ptsX.length * 0.98))

    const minX = sortedX[lo]
    const maxX = Math.max(sortedX[hi], minX + 0.5)
    const minY = sortedY[lo]
    const maxY = Math.max(sortedY[hi], minY + 0.5)
    const minZ = sortedZ[lo]
    const maxZ = Math.max(sortedZ[hi], minZ + 0.5)

    // Floor level at 12th percentile Y; obstacle height band in middle 20%..75%
    const floorY = sortedY[Math.floor(ptsY.length * 0.12)]
    const obsLowY = minY + (maxY - minY) * 0.22
    const obsHighY = minY + (maxY - minY) * 0.72

    this.bounds = { minX, maxX, minZ, maxZ, floorY, minY, maxY }

    // Count points in obstacle band per cell
    const counts = new Uint16Array(N * N)
    for (let i = 0; i < ptsX.length; i++) {
      const y = ptsY[i]
      if (y < obsLowY || y > obsHighY) continue
      const gx = Math.floor(((ptsX[i] - minX) / (maxX - minX)) * (N - 1))
      const gz = Math.floor(((ptsZ[i] - minZ) / (maxZ - minZ)) * (N - 1))
      if (gx >= 0 && gx < N && gz >= 0 && gz < N) {
        counts[gz * N + gx]++
      }
    }

    // Mark cells with sufficient point density as geometry obstacles
    for (let idx = 0; idx < N * N; idx++) {
      if (counts[idx] >= 6) {
        this.geoOccupied[idx] = 1
      }
    }

    this._rebuildCombinedGrid()
  }

  _rebuildCombinedGrid() {
    const N = this.gridSize
    this.occupied.set(this.geoOccupied)
    if (!this.bounds) return

    const { minX, maxX, minZ, maxZ } = this.bounds
    const cellW = (maxX - minX) / N
    const cellD = (maxZ - minZ) / N

    for (const obs of this.manualObstacles) {
      const rx = Math.ceil(obs.radius / Math.max(cellW, 1e-4))
      const rz = Math.ceil(obs.radius / Math.max(cellD, 1e-4))
      const cx = Math.floor(((obs.x - minX) / (maxX - minX)) * (N - 1))
      const cz = Math.floor(((obs.z - minZ) / (maxZ - minZ)) * (N - 1))
      for (let dz = -rz; dz <= rz; dz++) {
        for (let dx = -rx; dx <= rx; dx++) {
          const gx = cx + dx
          const gz = cz + dz
          if (gx >= 0 && gx < N && gz >= 0 && gz < N) {
            const wx = minX + ((gx + 0.5) / N) * (maxX - minX)
            const wz = minZ + ((gz + 0.5) / N) * (maxZ - minZ)
            if (Math.hypot(wx - obs.x, wz - obs.z) <= obs.radius) {
              this.occupied[gz * N + gx] = 1
            }
          }
        }
      }
    }
  }

  worldToGrid(x, z) {
    const N = this.gridSize
    const { minX, maxX, minZ, maxZ } = this.bounds
    const gx = Math.max(0, Math.min(N - 1, Math.floor(((x - minX) / (maxX - minX)) * (N - 1))))
    const gz = Math.max(0, Math.min(N - 1, Math.floor(((z - minZ) / (maxZ - minZ)) * (N - 1))))
    return { gx, gz }
  }

  gridToWorld(gx, gz, yOverride = null) {
    const N = this.gridSize
    const { minX, maxX, minZ, maxZ, floorY } = this.bounds
    return {
      x: minX + ((gx + 0.5) / N) * (maxX - minX),
      y: yOverride !== null ? yOverride : floorY + 0.15,
      z: minZ + ((gz + 0.5) / N) * (maxZ - minZ),
    }
  }

  _nearestWalkable(gx, gz) {
    const N = this.gridSize
    if (this.occupied[gz * N + gx] === 0) return { gx, gz }
    for (let r = 1; r < N; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue
          const nx = gx + dx
          const nz = gz + dz
          if (nx >= 0 && nx < N && nz >= 0 && nz < N && this.occupied[nz * N + nx] === 0) {
            return { gx: nx, gz: nz }
          }
        }
      }
    }
    return null
  }

  /**
   * Find shortest obstacle-aware path using 8-directional A*.
   * Returns { points: [{x,y,z}], distance, cells } or null if unreachable.
   */
  findPath(startWorld, goalWorld) {
    if (!this.bounds) return null
    const N = this.gridSize
    const sRaw = this.worldToGrid(startWorld.x, startWorld.z)
    const gRaw = this.worldToGrid(goalWorld.x, goalWorld.z)

    const start = this._nearestWalkable(sRaw.gx, sRaw.gz)
    const goal = this._nearestWalkable(gRaw.gx, gRaw.gz)
    if (!start || !goal) return null

    const startIdx = start.gz * N + start.gx
    const goalIdx = goal.gz * N + goal.gx
    if (startIdx === goalIdx) {
      return {
        points: [
          this.gridToWorld(start.gx, start.gz, startWorld.y),
          { x: goalWorld.x, y: goalWorld.y, z: goalWorld.z },
        ],
        distance: Math.hypot(goalWorld.x - startWorld.x, goalWorld.z - startWorld.z),
        cells: 1,
      }
    }

    const gScore = new Float32Array(N * N).fill(Infinity)
    const fScore = new Float32Array(N * N).fill(Infinity)
    const cameFrom = new Int32Array(N * N).fill(-1)
    const closed = new Uint8Array(N * N)

    const h = (x, z) => Math.hypot(goal.gx - x, goal.gz - z)
    gScore[startIdx] = 0
    fScore[startIdx] = h(start.gx, start.gz)

    const open = [startIdx]
    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142],
    ]

    while (open.length > 0) {
      // Pick lowest fScore node
      let bestPos = 0
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i
      }
      const cur = open[bestPos]
      open.splice(bestPos, 1)

      if (cur === goalIdx) {
        const pathIndices = []
        let c = cur
        while (c !== -1) {
          pathIndices.push(c)
          c = cameFrom[c]
        }
        pathIndices.reverse()

        const pathY = Math.min(goalWorld.y, this.bounds.floorY + 0.25)
        const points = pathIndices.map(idx => {
          const gz = Math.floor(idx / N)
          const gx = idx % N
          return this.gridToWorld(gx, gz, pathY)
        })
        points[points.length - 1] = { x: goalWorld.x, y: goalWorld.y, z: goalWorld.z }

        let distance = 0
        for (let i = 1; i < points.length; i++) {
          distance += Math.hypot(
            points[i].x - points[i - 1].x,
            points[i].y - points[i - 1].y,
            points[i].z - points[i - 1].z
          )
        }
        return { points, distance, cells: points.length }
      }

      closed[cur] = 1
      const cx = cur % N
      const cz = Math.floor(cur / N)

      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx
        const nz = cz + dz
        if (nx < 0 || nx >= N || nz < 0 || nz >= N) continue
        const nIdx = nz * N + nx
        if (closed[nIdx] || this.occupied[nIdx] === 1) continue

        // Prevent diagonal corner cutting through adjacent obstacles
        if (dx !== 0 && dz !== 0) {
          if (this.occupied[cz * N + nx] === 1 || this.occupied[nz * N + cx] === 1) continue
        }

        const tentativeG = gScore[cur] + cost
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = cur
          gScore[nIdx] = tentativeG
          fScore[nIdx] = tentativeG + h(nx, nz)
          if (!open.includes(nIdx)) open.push(nIdx)
        }
      }
    }

    return null
  }
}


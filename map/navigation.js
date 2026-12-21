import { bounds as villageBounds, clearOfRiver } from './layout.js'
// Quarter-unit clearance grid. Find the nearest reachable cell even for
// clicks on roofs, water or the far side of a closed fence.
export function navigation(blocks, bounds = villageBounds, walkable = clearOfRiver) {
  const { west, east, north, south } = bounds
  const w = (east - west) * 4 + 1,
    h = (south - north) * 4 + 1,
    n = w * h,
    terrain = new Uint8Array(n)
  const px = (i) => (i % w) / 4 + west,
    pz = (i) => ((i / w) | 0) / 4 + north
  const index = (x, z) => Math.round((x - west) * 4) + Math.round((z - north) * 4) * w
  for (let i = 0; i < n; i++) {
    const x = px(i),
      z = pz(i)
    terrain[i] = (!bounds.contains || bounds.contains(x, z)) && walkable(x, z)
  }
  // Rasterize each obstacle locally instead of scanning every prop for each cell.
  function block(grid, { x, z }, clearance) {
    const x0 = Math.max(west, Math.ceil((x - clearance) * 4) / 4)
    const z0 = Math.max(north, Math.ceil((z - clearance) * 4) / 4)
    for (let u = x0; u <= Math.min(east, x + clearance); u += 0.25)
      for (let v = z0; v <= Math.min(south, z + clearance); v += 0.25)
        if ((u - x) ** 2 + (v - z) ** 2 < clearance ** 2) grid[index(u, v)] = 0
  }
  for (const b of blocks) block(terrain, b, b.rad + 0.32)
  function clear(x, z, u, v, grid = terrain) {
    // Walk the exact sequence of grid crossings. Sampling a long segment at
    // fixed intervals can skip a blocked corner and strand a moving actor.
    const x0 = (x - west) * 4,
      z0 = (z - north) * 4
    const endX = Math.round((u - west) * 4),
      endZ = Math.round((v - north) * 4)
    let col = Math.round(x0),
      row = Math.round(z0)
    if (
      col < 0 ||
      col >= w ||
      row < 0 ||
      row >= h ||
      endX < 0 ||
      endX >= w ||
      endZ < 0 ||
      endZ >= h ||
      !grid[col + row * w]
    )
      return false
    const sx = Math.sign(endX - col),
      sz = Math.sign(endZ - row)
    const dx = Math.abs(u - x) * 4,
      dz = Math.abs(v - z) * 4
    let nextX = 0.5 + sx * (col - x0),
      nextZ = 0.5 + sz * (row - z0)
    while (col !== endX || row !== endZ) {
      const crossX = col === endX ? Infinity : nextX * dz
      const crossZ = row === endZ ? Infinity : nextZ * dx
      const i = col + row * w
      // A diagonal through a vertex needs both adjacent cells open, like A*.
      if (crossX <= crossZ) {
        if (!grid[i + sx]) return false
        col += sx
        nextX++
      }
      if (crossZ <= crossX) {
        if (!grid[i + sz * w]) return false
        row += sz
        nextZ++
      }
      if (!grid[col + row * w]) return false
    }
    return true
  }
  function route(from, x, z, obstacles = [], radius = 0) {
    // Only the moving actor's search sees temporary obstacles. This keeps
    // static line-of-sight tests and later searches independent.
    const start = index(from.x, from.z)
    const grid = obstacles.length || !terrain[start] ? terrain.slice() : terrain
    for (const obj of obstacles) block(grid, obj, radius + 0.02)
    if (bounds.constrain) [x, z] = bounds.constrain(x, z)
    else {
      x = Math.max(west, Math.min(east, x))
      z = Math.max(north, Math.min(south, z))
    }
    // A stranded actor may leave its own cell. Never open that tile for
    // other searches or let an escape path cut through the next obstacle.
    if (grid !== terrain) grid[start] = 1
    let goal = index(x, z),
      best = Infinity
    const score = (i) => (px(i) - x) ** 2 + (pz(i) - z) ** 2
    if (!grid[goal])
      for (let i = 0; i < n; i++)
        if (grid[i]) {
          const d = score(i)
          if (d < best) {
            best = d
            goal = i
          }
        }
    // Most clicks in the enlarged meadows have a clear line of travel.
    // Check it before allocating the full set of A* search buffers.
    if (goal === start) return []
    if (safe(from.x, from.z, goal)) return [{ x: px(goal), z: pz(goal) }]
    const parent = new Int32Array(n).fill(-1),
      cost = new Float32Array(n).fill(Infinity),
      closed = new Uint8Array(n)
    const pending = [start],
      rank = new Float32Array(n)
    cost[start] = 0
    let near = start,
      bestDist = Infinity
    while (pending.length) {
      let j = 0
      for (let k = 1; k < pending.length; k++) if (rank[pending[k]] < rank[pending[j]]) j = k
      const a = pending[j]
      pending[j] = pending.at(-1)
      pending.pop()
      closed[a] = 1
      const d = score(a)
      if (d < bestDist) {
        bestDist = d
        near = a
      }
      if (a === goal) {
        near = a
        break
      }
      for (const dx of [-1, 0, 1])
        for (const dz of [-1, 0, 1]) {
          const b = a + dx + dz * w
          if (
            closed[b] ||
            !grid[b] ||
            !grid[a + dx] ||
            !grid[a + dz * w] ||
            Math.abs(px(b) - px(a)) > 0.26
          )
            continue
          const g = cost[a] + (dx && dz ? 1.414214 : 1)
          if (cost[b] <= g) continue
          if (a === start && !safe(from.x, from.z, b)) continue
          if (!isFinite(cost[b])) pending.push(b)
          cost[b] = g
          parent[b] = a
          // Octile distance matches the eight allowed movement directions.
          const ax = Math.abs(px(b) - px(goal)),
            az = Math.abs(pz(b) - pz(goal))
          rank[b] = g + 4 * (Math.max(ax, az) + 0.414214 * Math.min(ax, az))
        }
    }
    // Path smoothing must not cut across a circular body between grid samples.
    function safe(u, v, b) {
      const dx = px(b) - u,
        dz = pz(b) - v
      for (const o of obstacles) {
        const along = (o.x - u) * dx + (o.z - v) * dz
        // As in availableStep, allow separation when already in contact.
        if (along <= 0) continue
        const t = Math.min(1, along / (dx * dx + dz * dz))
        if (Math.hypot(o.x - u - dx * t, o.z - v - dz * t) < radius - 1e-12) return false
      }
      return clear(u, v, px(b), pz(b), grid)
    }
    const chain = [],
      path = []
    for (let i = near; i !== start; i = parent[i]) chain.push(i)
    let u = from.x,
      v = from.z
    while (chain.length) {
      let k = 0
      while (k < chain.length - 1 && !safe(u, v, chain[k])) k++
      u = px(chain[k])
      v = pz(chain[k])
      path.push({ x: u, z: v })
      chain.length = k
    }
    return path
  }
  // Reset must work even if there is no path out of the current cell. Find
  // the main walkable region after excluding live bodies and the portal.
  route.nearestSafe = (from, hazards = []) => {
    const grid = terrain.slice()
    for (const hazard of hazards) block(grid, hazard, hazard.rad)
    const start = index(from.x, from.z)
    const queue = new Int32Array(n)
    let largest = 0,
      nearest = null
    const directions = [-1, 1, -w, w]
    for (let seed = 0; seed < n; seed++) {
      if (grid[seed] !== 1) continue
      let count = 1,
        best = Infinity,
        candidate = null
      grid[seed] = 2
      queue[0] = seed
      for (let j = 0; j < count; j++) {
        const i = queue[j]
        const col = i % w
        for (const offset of directions) {
          if ((offset === -1 && col === 0) || (offset === 1 && col === w - 1)) continue
          const neighbor = i + offset
          if (grid[neighbor] !== 1) continue
          grid[neighbor] = 2
          queue[count++] = neighbor
        }
        // Leave room to take a step in every direction after landing.
        if (i === start || col === 0 || col === w - 1) continue
        const d = (px(i) - from.x) ** 2 + (pz(i) - from.z) ** 2
        if (d >= best) continue
        if (
          !grid[i - 1] ||
          !grid[i + 1] ||
          !grid[i - w] ||
          !grid[i + w] ||
          !grid[i - w - 1] ||
          !grid[i - w + 1] ||
          !grid[i + w - 1] ||
          !grid[i + w + 1]
        )
          continue
        best = d
        candidate = { x: px(i), z: pz(i) }
      }
      if (candidate && count > largest) {
        largest = count
        nearest = candidate
      }
    }
    return nearest
  }
  // Melee and pursuit must respect the same cliffs and props as movement.
  route.clear = (a, b) => clear(a.x, a.z, b.x, b.z)
  return route
}

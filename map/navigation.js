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
  for (let i = 0; i < n; i++) terrain[i] = walkable(px(i), pz(i))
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
    const steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) * 12))
    for (let j = 0; j <= steps; j++)
      if (!grid[index(x + ((u - x) * j) / steps, z + ((v - z) * j) / steps)]) return false
    return true
  }
  function route(from, x, z, obstacles = [], radius = 0) {
    // Only the moving actor's search sees temporary obstacles. This keeps
    // static line-of-sight tests and later searches independent.
    const grid = obstacles.length ? terrain.slice() : terrain
    for (const obj of obstacles) block(grid, obj, radius + 0.02)
    x = Math.max(west, Math.min(east, x))
    z = Math.max(north, Math.min(south, z))
    const start = index(from.x, from.z),
      parent = new Int32Array(n).fill(-1),
      cost = new Float32Array(n).fill(Infinity),
      closed = new Uint8Array(n)
    // At contact the rounded starting cell can fall inside a body. Allow
    // departure, then check the first edge from the exact world position.
    if (obstacles.length) grid[start] = terrain[start]
    let goal = index(x, z),
      best = Infinity
    const score = (i) => Math.hypot(px(i) - x, pz(i) - z)
    if (!grid[goal])
      for (let i = 0; i < n; i++)
        if (grid[i]) {
          const d = score(i)
          if (d < best) {
            best = d
            goal = i
          }
        }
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
          if (a === start && obstacles.length && !safe(from.x, from.z, b)) continue
          if (!isFinite(cost[b])) pending.push(b)
          cost[b] = g
          parent[b] = a
          rank[b] = g + Math.hypot(px(b) - px(goal), pz(b) - pz(goal)) * 4
        }
    }
    // Path smoothing must not cut across a circular body between grid samples.
    function safe(u, v, b) {
      const dx = px(b) - u,
        dz = pz(b) - v
      for (const o of obstacles) {
        const t = Math.max(0, Math.min(1, ((o.x - u) * dx + (o.z - v) * dz) / (dx * dx + dz * dz)))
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
  // Melee and pursuit must respect the same cliffs and props as movement.
  route.clear = (a, b) => clear(a.x, a.z, b.x, b.z)
  return route
}

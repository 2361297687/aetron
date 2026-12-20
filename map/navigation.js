import { waterAt } from './terrain.js'
// Quarter-unit clearance grid. Find the nearest reachable cell even for
// clicks on roofs, water or the far side of a closed fence.
export function navigation(blocks) {
  const w = 157,
    h = 129,
    n = w * h,
    grid = new Uint8Array(n)
  const px = (i) => (i % w) / 4 - 16,
    pz = (i) => ((i / w) | 0) / 4 - 16
  const index = (x, z) => Math.round((x + 16) * 4) + Math.round((z + 16) * 4) * w
  for (let i = 0; i < n; i++) {
    const x = px(i),
      z = pz(i)
    grid[i] =
      !waterAt(x, z) &&
      !(x > 8.18 && x < 14.16 && Math.abs(z) > 1.08 && Math.abs(z) < 1.89) &&
      !(x > 8.5 && x < 14 && Math.abs(z) > 1.08) &&
      !blocks.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < (b.rad + 0.32) ** 2)
  }
  function clear(x, z, u, v) {
    const steps = Math.ceil(Math.hypot(u - x, v - z) * 12)
    for (let j = 0; j <= steps; j++)
      if (!grid[index(x + ((u - x) * j) / steps, z + ((v - z) * j) / steps)]) return false
    return true
  }
  return function route(from, x, z) {
    const start = index(from.x, from.z),
      parent = new Int32Array(n).fill(-1),
      cost = new Float32Array(n).fill(Infinity),
      closed = new Uint8Array(n)
    let goal = start,
      best = Infinity
    const score = (i) => Math.hypot(px(i) - x, pz(i) - z)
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
      if (a === goal) break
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
          if (!isFinite(cost[b])) pending.push(b)
          cost[b] = g
          parent[b] = a
          rank[b] = g + Math.hypot(px(b) - px(goal), pz(b) - pz(goal)) * 4
        }
    }
    const chain = [],
      path = []
    for (let i = near; i !== start; i = parent[i]) chain.push(i)
    let u = from.x,
      v = from.z
    while (chain.length) {
      let k = 0
      while (k < chain.length - 1 && !clear(u, v, px(chain[k]), pz(chain[k]))) k++
      u = px(chain[k])
      v = pz(chain[k])
      path.push({ x: u, z: v })
      chain.length = k
    }
    return path
  }
}

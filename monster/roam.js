import { availableStep, mushroomRadius } from './contact.js'
import { gateRadius } from '../map/gates.js'

export const roamRadius = 3.2
const spacing = 2 * mushroomRadius
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Sample short, walkable chords inside the home circle. A straight segment
// between two points in the circle can never take the mushroom outside it.
function waypoint(m, area, hero, others, random) {
  const { bounds, gate, route, height } = area
  for (let i = 0; i < 12; i++) {
    const a = random() * Math.PI * 2
    const r = roamRadius * Math.sqrt(random())
    const p = { x: m.home.x + Math.sin(a) * r, z: m.home.z + Math.cos(a) * r }
    if (
      bounds &&
      (p.x < bounds.west || p.x > bounds.east || p.z < bounds.north || p.z > bounds.south)
    )
      continue
    const d = distance(m, p)
    if (d < 1.2 || d > 4.5 || !route.clear(m, p)) continue
    if (gate && availableStep(m, p, d, [gate], height, gateRadius + 1.05) < d) continue
    if (
      availableStep(m, p, d, [hero], height) < d ||
      availableStep(m, p, d, others, height, spacing) < d
    )
      continue
    return p
  }
}

export function roam(m, dt, area, hero, monsters, random) {
  m.wait -= dt
  if (m.wait > 0) return
  const others = monsters.filter((o) => o !== m && o.hp)
  if (!m.waypoint) {
    m.waypoint = waypoint(m, area, hero, others, random)
    if (!m.waypoint) {
      m.wait = 0.5 + random()
      return
    }
  }
  const p = m.waypoint
  const d = distance(m, p)
  const step = Math.min(d, dt * m.speed)
  let travel = Math.min(
    availableStep(m, p, step, [hero], area.height),
    availableStep(m, p, step, others, area.height, spacing),
  )
  if (d > 0) {
    m.yaw = Math.atan2(p.x - m.x, p.z - m.z)
    const next = {
      x: m.x + ((p.x - m.x) * travel) / d,
      z: m.z + ((p.z - m.z) * travel) / d,
    }
    // The initial long segment can just graze a corner between grid samples.
    if (area.route.clear(m, next)) {
      m.x = next.x
      m.z = next.z
      m.stride += travel
    } else travel = 0
  }
  if (d <= step || travel < step) {
    m.waypoint = null
    m.wait = 0.85 + random() * 1.85
  }
}

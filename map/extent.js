// Streets run along X/Z. At a 45° yaw, screen right and downhill instead
// follow x-z and x+z. Keep limits in these sums so corner nodes land on
// the quarter-unit navigation grid without rounding rotated coordinates.
const k = Math.SQRT1_2
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a))
export function extent(side, back, front) {
  return {
    west: (back - side) / 2,
    east: (front + side) / 2,
    north: (back - side) / 2,
    south: (front + side) / 2,
    left: -side * k,
    right: side * k,
    top: back * k,
    bottom: front * k,
    contains(x, z) {
      return Math.abs(x - z) <= side && x + z >= back && x + z <= front
    },
    constrain(x, z) {
      const u = clamp(x - z, -side, side),
        v = clamp(x + z, back, front)
      return [(v + u) / 2, (v - u) / 2]
    },
  }
}

export function toWorld(u, v) {
  return [(u + v) * k, (v - u) * k]
}

// Coordinates in the camera plane. At 30° pitch each unit of downhill
// travel projects to half a unit, while elevation projects upward.
const rise = Math.cos(Math.PI / 6)
export function projectedDistance(dx, dy, dz) {
  return Math.hypot((dx - dz) * k, ((dx + dz) * k) / 2 - dy * rise)
}

export function framing({ bounds, height }, pos, halfWidth, halfHeight) {
  const { left, right, top, bottom } = bounds
  const u = (pos.x - pos.z) * k
  const v = (pos.x + pos.z) * k
  const down = v / 2 - pos.y * rise
  const edge = (limit) => limit / 2 - height(...toWorld(u, limit)) * rise
  // Leave just enough room for hair, hands and the foot ring.
  const x = clamp(u, left + halfWidth - 0.74, right - halfWidth + 0.74)
  const y = clamp(down, edge(top) + halfHeight - 1.04, edge(bottom) - halfHeight + 1.12)
  return { x, y, offsetX: u - x, offsetY: down - y }
}

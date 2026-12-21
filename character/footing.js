// The InkFull rig uses centimetre-like sculpt units. The bind pose has a
// 0.155 rad stance, with the heel 3 units behind the ankle and toes 10 ahead.
export const scale = 0.0201
export const legSegment = 13.55
export const walkStride = 46,
  runStride = 78
const { min, max, sin, cos, hypot, atan2, acos, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ease(t) {
  t = min(1, max(t, 0))
  return t * t * (3 - 2 * t)
}

// During stance, dZ / dPhase equals minus the stride length. The swing arc
// returns to heel strike at exactly the same velocity, including mid-blend.
export function step(u, run) {
  const stance = mix(0.5, 0.315, run)
  const t = max(0, (u - stance) / (1 - stance))
  const z = mix(walkStride, runStride, run) * (stance / 2 - u + ease(t))
  const pitch =
    -0.16 * (1 - ease(u / 0.105)) +
    mix(0.26, 0.5, run) * ease((u - 0.63 * stance) / (0.37 * stance)) +
    mix(0.12, 0.58, run) * ease(t / 0.33) -
    mix(0.54, 1.24, run) * ease((t - 0.33) / 0.57)
  const lift = sin(t * PI)
  return { z, pitch, up: mix(4 * lift ** 2, lift * (12 - 4 * lift), run) }
}

export function footing(u, run, amount, s, yaw, pos, height) {
  const gait = step(u, run)
  const x = s * mix(9.45, 7.35, amount)
  const z = mix(s * 2.65, gait.z, amount)
  const right = cos(yaw),
    forward = sin(yaw)
  function sample(dx, dz) {
    if (!height) return 0
    const h = height(
      pos.x + scale * ((x + dx) * right + (z + dz) * forward),
      pos.z + scale * ((z + dz) * right - (x + dx) * forward),
    )
    // A foot close to the edge of a cliff must not snap to the next terrace.
    return min(10, max(-10, (h - pos.y) / scale))
  }
  const heel = sample(0, -3),
    toe = sample(0, 10)
  const rise = min(0.76, max(-0.76, (toe - heel) / 13))
  const roll = Math.atan(min(0.68, max(-0.68, (sample(4, 2) - sample(-4, 2)) / 8)))
  const slope = Math.atan(rise)
  const rock = amount * gait.pitch
  const sole = max(3.8 * cos(rock) - 3 * sin(rock), 4 * cos(rock) + 10 * sin(rock))
  const y =
    max(heel + 3 * rise, sample(0, 0)) + sole * hypot(1, rise, Math.tan(roll)) + amount * gait.up
  return { x, y, z, roll, pitch: rock - slope }
}

// Lower the pelvis just enough to reach the lower contact on a cross slope.
export function maxHipHeight(target, dx, dz) {
  return target.y + Math.sqrt(max(0, (legSegment * 2 - 0.06) ** 2 - dx * dx - dz * dz))
}
export function legAngles(dx, down, dz) {
  const vertical = hypot(dx, down)
  const half = acos(min(1, hypot(vertical, dz) / (2 * legSegment)))
  return { roll: atan2(dx, down), hip: -atan2(dz, vertical) - half, knee: 2 * half }
}

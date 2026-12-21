// The InkFull rig uses centimetre-like sculpt units. The bind pose has a
// 0.155 rad stance, with the heel 3 units behind the ankle and toes 10 ahead.
export const scale = 0.0201
export const legSegment = 13.55
export const walkStride = 62,
  runStride = 104
const { min, max, sin, cos, hypot, atan2, acos, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ease(t) {
  t = min(1, max(t, 0))
  return t * t * (3 - 2 * t)
}

// One cycle goes from heel strike to the next strike of the same heel.
// Walk has a brief double support, run has a flight phase between contacts.
export function step(u, run) {
  const stance = mix(0.54, 0.3, run) - 0.066 * run * (1 - run)
  const t = max(0, (u - stance) / (1 - stance))
  const z = mix(13.45, 10.75, run) + mix(walkStride, runStride, run) * (ease(t) - u)
  const landing = mix(-0.2, -0.095, run)
  const push = mix(0.55, 0.72, run)
  const pivot =
    landing * (1 - ease(u / (stance * 0.21))) +
    push * ease((u / stance - 0.48) / 0.52) +
    0.19 * ease(t / 0.22) -
    (push + 0.19 - landing) * ease((t - 0.22) / 0.61)
  const arc = sin(PI * t)
  const pitch = pivot + 0.53 * run * ease((t - 0.06) / 0.22) * (1 - ease((t - 0.39) / 0.23))
  // Reach forward with the shin before lowering the foot for the next stride.
  const reach = ease((t - 0.59) / 0.23) * (1 - ease((t - 0.87) / 0.13))
  const up = mix(
    3.55 * arc ** 2 + 0.5 * reach,
    4.05 * arc * (1 + 0.59 * cos(PI * t)) + 4.3 * reach,
    run,
  )
  return { z, pitch, up, pivot }
}

// Pivot about the heel on landing and about the toes during push-off.
// The point actually touching the road stays put as the ankle rolls over it.
function rollOffset(pitch) {
  return pitch < 0
    ? 3 * (cos(pitch) - 1) + 3.8 * sin(pitch)
    : 10 * (1 - cos(pitch)) + 4 * sin(pitch)
}

export function footing(u, run, amount, s, yaw, pos, height, guard = 0) {
  const gait = step(u, run)
  const rock = amount * gait.pitch
  const x = s * mix(9.45 + 0.8 * guard, 6.95, amount)
  const z = mix(s * (2.65 + 3.4 * guard), gait.z, amount) + rollOffset(amount * gait.pivot)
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

// Turn along the shortest arc, including when crossing the ±PI seam.
export function turnToward(yaw, target, dt, attacking) {
  const delta = target - yaw
  const limit = dt * (attacking ? 26 : 17)
  return yaw + min(limit, max(-limit, atan2(sin(delta), cos(delta))))
}

// Accelerate out of idle and brake into the final waypoint. Intermediate
// corners never trigger a full stop, and the route still clamps the last step.
export function pace(speed, top, dt, remaining, turn) {
  const acceleration = top / 0.14
  const braking = Math.sqrt(2 * acceleration * remaining)
  const steering = 0.22 + 0.78 * max(0, cos(turn))
  return min(top * steering, speed + acceleration * dt, braking)
}

import { signedSlope } from '../map/grade.js'

// The InkFull rig uses centimetre-like sculpt units. The bind pose has a
// 0.155 rad stance, with the heel 3 units behind the ankle and toes 10 ahead.
export const scale = 0.0201
export const legSegment = 13.55
// Alternating footfalls about nine frames apart at 30 fps on level ground.
export const walkStride = 62,
  runStride = 122
const { min, max, sin, cos, hypot, atan2, acos, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ease(t) {
  t = min(1, max(t, 0))
  return t * t * (3 - 2 * t)
}

// Match stride and step timing to the same incline. A fixed sampling
// interval keeps the adjustment independent of speed and frame rate.
export function incline(yaw, pos, height) {
  if (!height) return 0
  const x = sin(yaw) * 0.26,
    z = cos(yaw) * 0.26
  return signedSlope(height(pos.x + x, pos.z + z) - height(pos.x - x, pos.z - z), 0.52)
}

// Across a slope, narrow the stance and lift the rear heel sooner.
// Sideways tilt must not speed up a climb by shortening the stride.
export function strideProfile(run, yaw, pos, height, slope = incline(yaw, pos, height)) {
  const cross = Math.abs(incline(yaw + PI / 2, pos, height))
  // Keep stride shortening below the uphill speed reduction. A longer
  // swing and earlier heel lift provide the remaining clearance.
  const length = mix(walkStride, runStride, run) * (1 - 0.06 * Math.abs(slope))
  return { slope, cross, length }
}

export function strideHeight(w, run, slope) {
  const walk = 27.62 + 2.86 * sin(w + 0.16) ** 2
  const sprint = 25.4 + 4.8 * sin(w - 0.74) ** 2
  const descent = 25.56 + 2.88 * sin(w + 0.23 - 0.98 * run) ** 2
  return mix(mix(walk, sprint, run), descent, max(0, -slope)) + 1.48 * run * max(0, slope)
}

// One cycle goes from heel strike to the next strike of the same heel.
export function step(u, run, { slope, cross, length } = strideProfile(run, 0)) {
  const uphill = max(0, slope),
    downhill = max(0, -slope)
  // Brief double support at a walk, a flight phase between running contacts.
  const stance =
    mix(0.54, 0.25, run) -
    0.15 * run * (1 - run) -
    0.032 * Math.abs(slope) -
    0.03 * uphill * run -
    0.025 * cross * (1 - Math.abs(slope))
  const t = max(0, (u - stance) / (1 - stance))
  // Plant closer to the hips on a descent so the front knee stays soft
  // and the rear ankle can push off without folding under the shin.
  const landingZ =
    mix(13.45, 10.65, run) -
    (7.6 - 3 * downhill) * downhill -
    (0.1 + 0.8 * run) * uphill -
    1.4 * cross
  // Recover the heel quickly after push-off, then send the knee forward.
  // The correction and its derivative vanish at both ends of the swing.
  const pull = (run + 0.8 * uphill) * t ** 2 * (1 - t) ** 2 * (0.5 - t)
  const z = landingZ + length * (ease(t) + 1.7 * pull - u)
  const landing = mix(-0.2, -0.095, run) + 0.15 * uphill - 0.07 * downhill
  const push =
    mix(0.55, 0.78, run) +
    0.17 * Math.abs(slope) +
    (0.2 - 0.11 * run) * cross +
    (0.27 - 0.2 * run) * uphill
  const pushAt = 0.48 - max(uphill, cross) * (0.08 + 0.3 * run)
  const pivot =
    landing * (1 - ease(u / (stance * 0.21))) +
    push * ease((u / stance - pushAt) / (1 - pushAt)) +
    0.19 * ease(t / 0.22) -
    (push + 0.19 - landing) * ease((t - 0.22) / 0.61)
  const arc = sin(PI * t)
  const pitch =
    pivot + (0.53 - 0.38 * downhill) * run * ease((t - 0.06) / 0.22) * (1 - ease((t - 0.39) / 0.23))
  // Reach forward with the shin before lowering the foot for the next stride.
  const reach = ease((t - 0.59) / 0.23) * (1 - ease((t - 0.87) / 0.13))
  const up = mix(
    3.55 * arc ** 2 + 0.5 * reach,
    4.8 * arc * (1 + 0.59 * cos(PI * t)) + (4.3 - 2.7 * uphill) * reach,
    run,
  )
  const clearance = up * (1 - 0.5 * downhill * (1 - reach)) + 1.75 * downhill * reach
  return { z, pitch, up: clearance, pivot }
}

// Pivot about the heel on landing and about the toes during push-off.
// The point actually touching the road stays put as the ankle rolls over it.
function rollOffset(pitch, ground) {
  const pivot = pitch < 0 ? -3 : 10
  const depth = pitch < 0 ? 3.8 : 4
  return pivot * (cos(ground) - cos(ground + pitch)) + depth * (sin(ground + pitch) - sin(ground))
}

export function footing(
  u,
  run,
  amount,
  s,
  yaw,
  pos,
  height,
  guard = 0,
  profile = strideProfile(run, yaw, pos, height),
) {
  const gait = step(u, run, profile)
  const x =
    s * mix(9.45 + 0.8 * guard, 6.95 - 1.5 * run - (1.1 - 0.7 * run) * profile.cross, amount)
  let z = mix(s * (2.65 + 3.4 * guard), gait.z, amount)
  const right = cos(yaw),
    forward = sin(yaw)
  function sample(dx, dz) {
    if (!height) return 0
    const h = height(
      pos.x + scale * ((x + dx) * right + (z + dz) * forward),
      pos.z + scale * ((z + dz) * right - (x + dx) * forward),
    )
    return (h - pos.y) / scale
  }
  const rise = min(0.62, max(-0.62, (sample(0, 6) - sample(0, -6)) / 12))
  const groundPitch = -Math.atan(rise)
  z += rollOffset(amount * gait.pivot, groundPitch)
  const cross = min(0.4, max(-0.4, (sample(4, 2) - sample(-4, 2)) / 8))
  const rock = amount * gait.pitch
  const sole = max(3.8 * cos(rock) - 3 * sin(rock), 4 * cos(rock) + 10 * sin(rock))
  // Ignore the next terrace when a foot is close to a cliff.
  const ground = min(10, max(-10, sample(0, 0)))
  const y = ground + sole * hypot(1, rise, cross) + amount * gait.up
  return { x, y, z, roll: Math.atan(cross), pitch: rock + groundPitch }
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
  // A reversal must shed the old momentum before moving the other way.
  const steering = max(0, cos(turn))
  return min(top * steering, speed + acceleration * dt, braking)
}

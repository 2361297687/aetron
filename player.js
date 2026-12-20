import { MathUtils } from 'three'
import { PI, TAU, cos, sin, group } from './art.js'
import { makeBody, legSegment } from './player-model.js'

const scale = 0.019
// Travel over a full left/right gait cycle, in sculpt units.
const stride = 46
export const moveSpeed = stride * scale * 2.34
const mix = MathUtils.lerp
const ease = (x) => MathUtils.smoothstep(x, 0, 1)

// Ankle target follows the ground backwards at the same speed as the hip
// travels forwards. On the return pass the heel lifts and the knee folds.
function step(u) {
  let z,
    pitch,
    up = 0
  if (u < 0.5) {
    z = stride * (0.25 - u)
    pitch = -0.205 * (1 - ease(u / 0.13)) + 0.291 * ease((u - 0.36) / 0.14)
  } else {
    const t = (u - 0.5) * 2
    // Land at +stride/4 with the same velocity as at the start of stance.
    z = stride * (ease(t) - 0.5 * t - 0.25)
    pitch = 0.291 + 0.107 * sin(PI * t) - 0.496 * ease(t)
    up = 3.37 * sin(t * PI) ** 2
  }
  const y = 4.2 * cos(pitch) + (pitch > 0 ? 8.1 : -3.14) * sin(pitch) + up
  return { y, z, pitch }
}

export function hero(scene) {
  const root = group(scene)
  const { hips, belt, chest, head, blink, limbs } = makeBody(root)
  root.scale.setScalar(scale)
  root.rotation.y = PI / 4 - 0.46
  function pose(time, amount, phase) {
    const w = phase * TAU,
      breath = sin(time * 2.56)
    const sway = amount * sin(w)
    const height = mix(30.78, 28.59 + 1.9 * sin(w) ** 2, amount)
    hips.position.set(-1.11 * sway, height, 0)
    belt.rotation.y = -0.093 * cos(w) * amount
    chest.rotation.order = 'YXZ'
    chest.rotation.set(0.112 + 0.021 * amount, amount * 0.135 * cos(w), -0.036 * sway + 0.009 * breath)
    chest.scale.y = 1 + breath * 0.016 * (1 - amount)
    head.position.set(0, 41.78, 0.04 - 1.3 * amount)
    head.rotation.set(
      -0.085 - chest.rotation.x + 0.018 * breath - 0.031 * amount * cos(2 * w),
      -chest.rotation.y * 0.72 + 0.035 * sin(time * 1.94),
      0.024 * sway,
    )
    blink((time + 1.8) % 4.66 < 0.116)
    for (const { s, shoulder, elbow, hip, knee, ankle, deform } of limbs) {
      const u = (phase + (s > 0 ? 0.5 : 0)) % 1
      const swing = cos(u * TAU)
      shoulder.rotation.order = 'ZXY'
      shoulder.rotation.set(
        mix(0.19 + 0.026 * breath, 0.197 + 0.531 * swing, amount),
        0,
        s * (0.435 + 0.018 * breath - 0.131 * amount),
      )
      elbow.rotation.x = mix(-0.206, -0.56 + 0.29 * swing, amount)
      elbow.rotation.z = -s * 0.049
      const dest = step(u)
      const reachZ = mix(s * 2.65, dest.z, amount),
        down = height - mix(4.2, dest.y, amount)
      // Equal thigh and shin lengths give a bisector at the two-link IK solution.
      const halfBend = Math.acos(Math.min(1, Math.hypot(down, reachZ) / (2 * legSegment)))
      hip.rotation.order = 'ZXY'
      hip.rotation.z = s * (0.08 + 0.075 * (1 - amount)) + 0.039 * sway
      hip.rotation.x = -Math.atan2(reachZ, down) - halfBend
      knee.rotation.x = 2 * halfBend
      ankle.rotation.set(
        dest.pitch * amount - hip.rotation.x - knee.rotation.x,
        s * (0.19 - 0.132 * amount),
        -hip.rotation.z,
      )
      deform()
    }
  }
  let phase = 0,
    weight = 0,
    lastTime = 0
  pose(0, 0, 0)
  return {
    root,
    pose,
    animate(t, walking, distance) {
      const dt = t - lastTime
      lastTime = t
      weight = MathUtils.clamp(weight + dt * (walking ? 8 : -7), 0, 1)
      phase = weight === 0 ? 0 : (phase + distance / (scale * stride)) % 1
      pose(t, ease(weight), phase)
    },
  }
}

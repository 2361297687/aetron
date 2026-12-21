import { shortKnife, bladeTrail } from './knife.js'
import { slashPose } from './weapons.js'
import { punchPose } from './punch.js'
import { MathUtils } from 'three'
import { PI, TAU, cos, sin, group } from '../art.js'
import { loadCharacter, makeBody, legSegment } from './player-model.js'

const scale = 0.0201
// Travel over a full left/right gait cycle, in sculpt units.
const walkStride = 46,
  runStride = 78
const mix = MathUtils.lerp
const ease = (x) => MathUtils.smoothstep(x, 0, 1)

export function moveSpeed(run) {
  // World units per second, independent of the character mesh scale.
  return mix(2.04516, 4.1496, run)
}

// Ankle target follows the ground backwards at the same speed as the hip
// travels forwards. On the return pass the heel lifts and the knee folds.
function walkStep(u) {
  const stride = walkStride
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
  return { z, pitch, up }
}

function runStep(u) {
  // Each foot supports the body for 31% of a cycle, leaving two flight phases.
  const contact = 0.31
  const t = Math.max(0, (u - contact) / (1 - contact))
  const z = runStride * (contact / 2 - u + ease(t))
  const pitch =
    -0.18 * (1 - ease(u / 0.1)) +
    0.54 * ease((u - 0.16) / 0.15) +
    0.56 * ease(t / 0.32) -
    1.28 * ease((t - 0.32) / 0.56)
  const lift = sin(PI * t)
  return { z, pitch, up: lift * (12 - 4.5 * lift) }
}

function step(u, run) {
  const walk = walkStep(u),
    fast = runStep(u)
  // Blend before solving the joints so the sole stays above ground.
  const pitch = mix(walk.pitch, fast.pitch, run)
  const z = mix(walk.z, fast.z, run)
  const up = mix(walk.up, fast.up, run)
  const y = 4.2 * cos(pitch) + (pitch > 0 ? 8.1 : -3.14) * sin(pitch) + up
  return { y, z, pitch }
}

export async function loadHero() {
  const template = await loadCharacter()
  return (scene) => hero(scene, template)
}

function hero(scene, template) {
  const root = group(scene)
  const { hips, belt, chest, head, blink, limbs, dress } = makeBody(root, template)
  const knife = shortKnife(limbs.find((l) => l.s === -1).elbow)
  const trace = bladeTrail(root, knife)
  let weapon = 'fist'
  root.scale.setScalar(scale)
  root.rotation.y = PI / 4 - 0.46
  function pose(time, amount, phase, run = 0, fight) {
    const w = phase * TAU,
      breath = sin(time * 2.56)
    const sway = amount * sin(w)
    const walkHeight = 28.59 + 1.9 * sin(w) ** 2
    const runHeight = 25.8 + 4.7 * sin(w - TAU * 0.112) ** 2
    const height = mix(30.78, mix(walkHeight, runHeight, run), amount)
    const sprint = run * amount
    const twist = cos(w + 0.44 * run)
    // Wind up, drive the leading shoulder forward and retract the fist.
    const action = fight?.lastWeapon === weapon ? fight : null
    const { load: wind, drive: punch } = punchPose(weapon === 'fist' ? action : null)
    knife.visible = weapon === 'knife'
    const { weight: cut, sweep, trail } = slashPose(knife.visible ? action : null)
    const turn = 2 * sweep - 1
    const flinch = fight ? sin((PI * fight.hit) / 0.35) : 0
    const hand = fight?.hand ?? 1
    hips.position.set(
      -1.11 * sway,
      height - 3.4 * wind - 1.4 * punch,
      10 * punch - 3 * wind - 4 * flinch,
    )
    belt.rotation.y = -(0.093 + 0.048 * run) * twist * amount
    belt.rotation.y += hand * (0.16 * wind - 0.24 * punch)
    hips.position.z += cut * (4 + 3 * sweep)
    hips.position.y -= cut * (2 + sweep)
    belt.rotation.y += cut * turn * 0.29
    chest.rotation.order = 'YXZ'
    chest.rotation.set(
      0.035 + 0.041 * amount + 0.157 * sprint,
      amount * (0.135 + 0.112 * run) * twist,
      -0.036 * sway + 0.009 * breath,
    )
    chest.rotation.x += 0.21 * punch - 0.09 * wind - 0.23 * flinch
    chest.rotation.y += hand * (0.46 * wind - 0.61 * punch)
    chest.rotation.y += cut * (0.17 + 0.57 * turn)
    chest.rotation.x += cut * (0.06 + 0.15 * turn)
    chest.rotation.z -= cut * turn * 0.15
    chest.scale.y = 1 + breath * 0.016 * (1 - amount)
    // Keep the jaw close to the neck as the torso leans into a stride.
    head.position.set(0, 18.8, -0.55 - 0.44 * amount - 1.12 * sprint)
    head.rotation.set(
      -0.056 + 0.034 * sprint - chest.rotation.x + 0.013 * breath - 0.024 * amount * cos(2 * w),
      -chest.rotation.y * 0.72 + 0.035 * sin(time * 1.94),
      0.024 * sway,
    )
    blink((time + 1.8) % 4.66 < 0.116)
    for (const { s, shoulder, elbow, hip, knee, ankle, deform } of limbs) {
      const u = (phase + (s > 0 ? 0.5 : 0)) % 1
      const swing = cos(u * TAU + 0.44 * run)
      shoulder.rotation.order = 'ZXY'
      shoulder.rotation.set(
        mix(0.084 + 0.026 * breath, 0.197 + (0.531 + 0.316 * run) * swing, amount),
        0,
        s * (0.435 + 0.018 * breath - 0.131 * amount),
      )
      elbow.rotation.x = mix(-0.136, -0.56 - 0.78 * run + 0.29 * swing, amount)
      elbow.rotation.z = -s * 0.049
      if (fight) {
        const strike = s === hand ? punch : 0
        const guard = s === hand ? wind : 0.58 * (wind + punch)
        shoulder.rotation.x -= 1.88 * strike + 0.25 * guard + 0.38 * flinch
        shoulder.rotation.z += s * (0.26 * guard + 0.28 * flinch)
        elbow.rotation.x -= 1.36 * guard
      }
      if (knife.visible && s === -1) {
        // Draw the arm out and back, then sweep diagonally in front of the torso.
        shoulder.rotation.order = 'YXZ'
        shoulder.rotation.y = cut * (-0.02 + 0.93 * turn)
        shoulder.rotation.x = mix(-0.19 + 0.37 * amount * swing, -1.41 + 0.58 * turn, cut)
        shoulder.rotation.z = mix(-0.54, -0.28, cut)
        elbow.rotation.x = mix(-0.41 - 0.27 * sprint, -0.31, cut)
        knife.rotation.set(
          mix(0.87, 1.51 - 0.27 * turn, cut),
          mix(-0.61, 0.02, cut),
          -0.42 - 0.58 * cut,
          'YXZ',
        )
      } else if (knife.visible) {
        shoulder.rotation.x += cut * 0.58
        shoulder.rotation.z += cut * 0.36
        elbow.rotation.x -= cut * 0.47
      }
      const dest = step(u, run)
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
    trace(time, trail)
  }
  let phase = 0,
    weight = 0,
    lastTime = 0
  pose(0, 0, 0)
  return {
    root,
    get weapon() {
      return weapon
    },
    equip({ top, bottom, weapon: equipped }) {
      dress(!!top, !!bottom)
      weapon = equipped || 'fist'
      knife.visible = weapon === 'knife'
    },
    pose,
    animate(t, moving, distance, run = 0, fight) {
      const dt = t - lastTime
      lastTime = t
      weight = MathUtils.clamp(weight + dt * (moving ? 8 : -7), 0, 1)
      const stride = mix(walkStride, runStride, run)
      phase = weight === 0 ? 0 : (phase + distance / (scale * stride)) % 1
      pose(t, ease(weight), phase, run, fight)
    },
  }
}

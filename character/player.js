import { signedSlope } from '../map/grade.js'
import { shortKnife, bladeTrail } from './knife.js'
import { slashPose } from './weapons.js'
import { expression } from './expression.js'
import { punchPose } from './punch.js'
import { MathUtils, Quaternion, Euler } from 'three'
import { PI, TAU, cos, sin, group } from '../art.js'
import { loadCharacter, makeBody } from './player-model.js'
import {
  scale,
  strideProfile,
  strideHeight,
  footing,
  maxHipHeight,
  legAngles,
  turnToward,
} from './footing.js'

const maxAnkleBend = 0.96
const mix = MathUtils.lerp
const ease = (x) => MathUtils.smoothstep(x, 0, 1)

export function moveSpeed(run) {
  // World units per second, independent of the character mesh scale.
  return mix(2.04516, 4.1496, run)
}

export async function loadHero() {
  const template = await loadCharacter()
  return (scene) => hero(scene, template)
}

function hero(scene, template) {
  const root = group(scene)
  const { hips, belt, chest, head, setExpression, limbs, dress } = makeBody(root, template)
  const knife = shortKnife(limbs.find((l) => l.s === -1).elbow)
  const trace = bladeTrail(root, knife)
  let weapon = 'fist'
  root.scale.setScalar(scale)
  root.rotation.y = PI / 4 - 0.46
  const rest = new Quaternion(),
    footRotation = new Quaternion(),
    orientation = new Euler()
  function pose(
    time,
    amount,
    phase,
    run = 0,
    fight,
    terrain,
    ready = fight?.combat ? 1 : 0,
    profile = strideProfile(run, root.rotation.y, root.position, terrain),
  ) {
    const w = phase * TAU,
      breath = sin(time * 2.56)
    const sway = amount * sin(w + 0.12 + 0.51 * run)
    const height = mix(30.78, strideHeight(w, run, profile.slope), amount)
    const sprint = run * amount
    // The torso compresses over the planted foot, then extends in flight.
    const compression = cos(2 * (w - 0.74)) * sprint
    const twist = cos(w + 0.11 + 0.62 * run)
    // Wind up, drive the leading shoulder forward and retract the fist.
    const action = fight?.lastWeapon === weapon ? fight : null
    const { load: wind, drive: punch } = punchPose(weapon === 'fist' ? action : null)
    knife.visible = weapon === 'knife'
    const { weight: cut, sweep, trail } = slashPose(knife.visible ? action : null)
    const turn = 2 * sweep - 1
    const flinch = fight?.hit ? sin((PI * fight.hit) / 0.35) : 0
    const hand = fight?.hand ?? 1
    const guard = knife.visible ? 0 : Math.max(ready, wind, punch)
    const planted = guard * (1 - amount)
    const bounce = sin(5.4 * time)
    hips.position.set(
      -(1.49 - 0.58 * run) * sway - 0.65 * planted * bounce,
      height - planted * (2.1 + 0.32 * bounce) - 1.1 * wind - 0.7 * flinch,
      5.5 * punch - 1.85 * wind - 2.15 * flinch,
    )
    // The pelvis leads with the stepping leg. The opposite shoulder follows.
    belt.rotation.y = (0.085 + 0.035 * run) * twist * amount
    belt.rotation.y += hand * (0.12 * wind - 0.22 * punch) - 0.1 * planted
    hips.position.z += cut * (4 + 3 * sweep)
    hips.position.y -= cut * (2 + sweep)
    belt.rotation.y += cut * turn * 0.29
    chest.rotation.order = 'YXZ'
    chest.rotation.set(
      0.035 + 0.043 * amount + 0.219 * sprint + 0.037 * compression + 0.068 * planted,
      -amount * (0.121 + 0.128 * run) * twist,
      -(0.029 + 0.028 * run) * sway + 0.009 * breath,
    )
    chest.rotation.x += 0.115 * punch - 0.06 * wind - 0.18 * flinch
    chest.rotation.y += hand * (0.24 * wind - 0.4 * punch) - 0.13 * planted * (1 - punch)
    chest.rotation.y += cut * (0.17 + 0.57 * turn)
    chest.rotation.x += cut * (0.06 + 0.15 * turn)
    chest.rotation.z -= cut * turn * 0.15
    chest.scale.y = 1 + breath * 0.016 * (1 - amount)
    // Keep the jaw close to the neck as the torso leans into a stride.
    head.position.set(0, 18.8, -0.55 - 0.44 * amount + 0.54 * sprint)
    head.rotation.set(
      -0.056 +
        0.138 * sprint +
        0.019 * compression +
        0.025 * guard -
        chest.rotation.x +
        0.013 * breath -
        0.014 * amount * cos(2 * w),
      -chest.rotation.y * 0.87 + 0.035 * sin(time * 1.94) * (1 - guard),
      0.019 * sway + 0.085 * flinch,
    )
    setExpression(expression(time, amount, sprint, guard, wind, punch, fight?.hit))
    for (const limb of limbs) {
      const u = (phase + (limb.s > 0 ? 0.5 : 0)) % 1
      const target = footing(
        u,
        run,
        amount,
        limb.s,
        root.rotation.y,
        root.position,
        terrain,
        guard,
        profile,
      )
      target.x -= hips.position.x + limb.hip.position.x
      target.z -= hips.position.z
      limb.target = target
      hips.position.y = Math.min(hips.position.y, maxHipHeight(target, target.x, target.z))
    }
    for (const { s, shoulder, elbow, hip, knee, ankle, deform, target } of limbs) {
      const u = (phase + (s > 0 ? 0.5 : 0)) % 1
      // The opposite arm drives forward with the knee. The forearm
      // trails the shoulder through the bottom of the swing.
      const swing = cos(u * TAU + 0.06 + 0.68 * run)
      const forearm = cos(u * TAU + 0.06 + 0.28 * run)
      shoulder.rotation.order = guard || (knife.visible && s === -1) ? 'YXZ' : 'ZXY'
      shoulder.rotation.set(
        mix(0.084 + 0.026 * breath, 0.125 + 0.17 * run + (0.45 + 0.33 * run) * swing, amount),
        0,
        s * (0.435 + 0.018 * breath - 0.178 * amount - 0.084 * sprint),
      )
      elbow.rotation.x = mix(-0.136, -0.41 - 0.62 * run + (0.13 + 0.27 * run) * forearm, amount)
      elbow.rotation.z = -s * (0.049 + 0.2 * sprint * (1 - swing))
      if (guard > 0) {
        // One hand extends along the line of attack, the other protects the jaw.
        const strike = s === hand ? punch : 0
        const draw = s === hand ? wind : 0
        const rock = 0.052 * bounce - 0.115 * amount * swing
        const arm = -0.74 + rock - s * 0.096 + 0.31 * draw - 0.16 * flinch
        shoulder.rotation.x = mix(shoulder.rotation.x, mix(arm, -1.66, strike), guard)
        shoulder.rotation.y = s * guard * mix(-0.31 + 0.16 * draw, 0.12, strike)
        shoulder.rotation.z =
          s * mix(s * shoulder.rotation.z, mix(0.3 + 0.15 * draw, 0.09, strike), guard)
        elbow.rotation.x = mix(elbow.rotation.x, mix(-1.87 + 0.09 * s - rock, -0.13, strike), guard)
        elbow.rotation.z -= s * 0.12 * guard * (1 - strike)
      }
      shoulder.rotation.x -= 0.34 * flinch * (1 - guard)
      shoulder.rotation.z += s * 0.19 * flinch
      if (knife.visible && s === -1) {
        // Draw the arm out and back, then sweep diagonally in front of the torso.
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
      const leg = legAngles(target.x, hips.position.y - target.y, target.z)
      hip.rotation.set(leg.hip, 0, leg.roll, 'ZXY')
      knee.rotation.x = leg.knee
      orientation.set(target.pitch, s * (0.1 - 0.08 * amount), target.roll, 'ZXY')
      footRotation.setFromEuler(orientation)
      ankle.quaternion
        .copy(hip.quaternion)
        .multiply(knee.quaternion)
        .invert()
        .multiply(footRotation)
      // A diagonal step at a ridge can combine a steep roll and pitch.
      // Limit the bend relative to the shin, independent of body orientation.
      const bend = ankle.quaternion.angleTo(rest)
      if (bend > maxAnkleBend) ankle.quaternion.rotateTowards(rest, bend - maxAnkleBend)
      deform()
    }
    trace(time, trail)
  }
  // Start in mid-support, with the left leg ready to step out of idle.
  const start = 0.16
  let facing = root.rotation.y,
    phase = start,
    guard = 0,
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
      if (knife.visible) guard = 0
    },
    pose,
    face(yaw) {
      facing = yaw
    },
    stop() {
      facing = root.rotation.y
      weight = 0
      phase = start
      guard = 0
    },
    animate(t, moving, distance, run = 0, fight, terrain, rise) {
      const dt = t - lastTime
      lastTime = t
      root.rotation.y = turnToward(root.rotation.y, facing, dt, fight?.windup > 0)
      weight = MathUtils.clamp(weight + dt * (moving && distance > 0 ? 6.5 : -6), 0, 1)
      guard = MathUtils.clamp(guard + dt * (fight?.combat ? 8 : -3.6), 0, 1)
      // Use the step actually taken, even while the model is finishing a turn.
      const slope = distance > 0 && rise !== undefined ? signedSlope(rise, distance) : undefined
      const profile = strideProfile(
        run,
        distance > 0 ? facing : root.rotation.y,
        root.position,
        terrain,
        slope,
      )
      phase = weight === 0 ? start : (phase + distance / (scale * profile.length)) % 1
      pose(t, ease(weight), phase, run, fight, terrain, ease(guard), profile)
    },
  }
}

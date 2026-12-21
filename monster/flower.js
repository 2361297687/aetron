import * as T from 'three'
import { hasCorpse } from './combat.js'
import { group, bake, ball, shape, tube, lathe, PI, TAU, sin, cos } from '../art.js'

// A pear-shaped stem and an upturned, asymmetric cap leave the face visible
// from the game's elevated camera. The yellow patches follow the curved skin.
export function flowerModel() {
  const base = group()
  lathe(
    base,
    (v) => (v.y < 0.18 ? 0xe8cc98 : 0xfff4d9),
    [
      [0.001, 0.02],
      [0.33, 0.03],
      [0.51, 0.105],
      [0.61, 0.23],
      [0.655, 0.4],
      [0.64, 0.51],
      [0.583, 0.66],
      [0.48, 0.83],
      [0.444, 1.02],
      [0.46, 1.2],
      [0.001, 1.22],
    ],
    0.027,
    (p) => {
      p.z -= 0.1 * p.y
    },
    40,
  )
  const hat = group(base, 0, 1.055, -0.137)
  hat.scale.set(1.18, 1.1, 1.18)
  hat.rotation.set(-0.35, 0.05, -0.073)
  const profile = [
    [0.001, 0.075],
    [0.46, 0.056],
    [0.695, -0.007],
    [0.81, -0.046],
    [0.884, -0.017],
    [0.913, 0.06],
    [0.879, 0.14],
    [0.774, 0.23],
    [0.649, 0.34],
    [0.56, 0.45],
    [0.44, 0.54],
    [0.29, 0.597],
    [0.13, 0.621],
    [0.001, 0.62],
  ]
  const colors = [
    0x7c4124, 0x985629, 0xf7c170, 0x9b4213, 0xe95508, 0xff8809, 0xffa90d, 0xff8b0a, 0xf66904,
    0xf97505, 0xff8a07, 0xff9b10, 0xffb214, 0xffb214,
  ]
  lathe(
    hat,
    (_, i) => colors[i % profile.length],
    profile,
    0.028,
    (p, a, i) => {
      p.y += 0.036 * sin(a * 3 + 0.12) * Math.min(1, p.x * p.x + p.z * p.z)
      p.x += 0.09 * p.y
    },
    56,
  )
  // Tangential ellipsoids sit just proud of the painted cap.
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7 + 0.48
    const spot = group(
      hat,
      0.727 * sin(a) + 0.02,
      0.257 + 0.018 * sin(3 * a + 0.12),
      0.727 * cos(a),
    )
    spot.rotation.set(-0.81, a, 0, 'YXZ')
    ball(spot, 0xffda20, 0, 0, 0, i % 2 ? 0.105 : 0.145, 0.13, 0.035)
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 - 0.48
    const spot = group(hat, 0.375 * sin(a) + 0.049, 0.566, 0.375 * cos(a))
    spot.rotation.set(-1.16, a, 0, 'YXZ')
    ball(spot, 0xffeb33, 0, 0, 0, 0.17, 0.137, 0.026)
  }
  const model = bake(base, null, false)
  model.children[0].receiveShadow = false
  return { model, faces: flowerFaces() }
}

// The faces share the same curved stem. Only the expression mesh changes.
function flowerFaces() {
  const smile = group(),
    hurt = group(),
    asleep = group()
  // Round black bead eyes on the slope of the face. Small props normally
  // use faceted geometry, but the eye outline must stay circular up close.
  const bead = new T.SphereGeometry(1, 24, 16)
  for (const s of [-1, 1]) {
    shape(smile, bead, 0x100c0b, s * 0.255, 0.827, 0.348, 0.077, 0.077, 0.077)
    tube(
      smile,
      0x311817,
      [
        [0, 0.766, 0.461],
        [0.043 * s, 0.728, 0.484],
        [0.089 * s, 0.741, 0.47],
        [0.11 * s, 0.772, 0.45],
      ],
      0.019,
      0,
      8,
    )
  }

  const ink = 0x221312
  // Follow the stem profile and its slight backward lean.
  function line(face, points, width) {
    const curve = points.map(([x, y]) => {
      const r = 0.48 + (0.83 - y) * (y < 0.83 ? 0.606 : 0.19)
      return [x, y, Math.sqrt(r * r - x * x) - 0.1 * y + 0.013]
    })
    tube(face, ink, curve, width, 0, 10)
  }
  for (const s of [-1, 1]) {
    // Squeeze both eyes tightly shut on impact, then relax the lids on defeat.
    for (const d of [-1, 1]) {
      line(
        hurt,
        [
          [s * 0.17, 0.818],
          [s * 0.243, 0.818 + d * 0.034],
          [s * 0.321, 0.818 + d * 0.063],
        ],
        0.028,
      )
    }
    line(
      asleep,
      [
        [s * 0.16, 0.82],
        [s * 0.24, 0.79],
        [s * 0.321, 0.817],
      ],
      0.023,
    )
  }
  line(
    hurt,
    [
      [-0.105, 0.704],
      [-0.045, 0.746],
      [0, 0.736],
      [0.045, 0.746],
      [0.105, 0.704],
    ],
    0.022,
  )
  line(
    asleep,
    [
      [-0.062, 0.72],
      [0, 0.735],
      [0.062, 0.72],
    ],
    0.017,
  )
  return [smile, hurt, asleep].map((face) => bake(face, null, false).children[0].geometry)
}

export function flowerView(parent, { model, faces }, monster, index) {
  const root = group(parent)
  root.scale.setScalar(0.895)
  const body = model.clone()
  const support = group(root)
  support.add(body)
  body.rotation.order = 'YXZ'
  const [smile, hurt, asleep] = faces
  const face = new T.Mesh(smile, body.children[0].material)
  body.add(face)
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.61, 32),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0x44200a,
      opacity: 0.29,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -PI / 2
  const ring = new T.Mesh(
    new T.RingGeometry(0.79, 0.855, 48),
    new T.MeshBasicMaterial({
      color: 0xffdf39,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    }),
  )
  ring.rotation.x = -PI / 2
  const footing = group(root, 0, 0.042, 0)
  footing.add(shadow, ring)
  const up = new T.Vector3(0, 1, 0),
    normal = new T.Vector3()
  const rest = PI / 4 + sin(index * 2.1 - 0.61) * 0.39
  let lastTime = 0
  function animate(t, selected, height) {
    const m = monster
    const { x, z, hit, state } = m
    root.visible = !!m.hp || hasCorpse(m)
    if (!root.visible) return
    const h = height(x, z)
    root.position.set(x, h, z)
    normal
      .set(height(x - 0.2, z) - height(x + 0.2, z), 0.4, height(x, z - 0.2) - height(x, z + 0.2))
      .normalize()
    footing.quaternion.setFromUnitVectors(up, normal)
    ring.visible = selected && !!m.hp
    if (!m.hp) {
      // Tip away from the attacker onto the slope, then settle motionless.
      const fall = T.MathUtils.smoothstep(m.deadAge, 0, 0.36)
      const settle = T.MathUtils.smoothstep(m.deadAge, 0.29, 0.46)
      const arc = sin(PI * fall)
      support.quaternion.copy(footing.quaternion)
      support.scale.y = 1 - 0.26 * settle
      body.scale.setScalar(1.04)
      body.rotation.set(-1.23 * fall, m.yaw, 0.15 * fall)
      const offset = 0.49 * fall
      body.position.set(sin(m.yaw) * offset, 0.035 + 0.54 * fall + 0.19 * arc, cos(m.yaw) * offset)
      shadow.scale.set(1 + 0.39 * fall, 1 + 0.24 * fall, 1)
      face.geometry = m.deadAge < 0.2 ? hurt : asleep
      return
    }
    support.quaternion.identity()
    support.scale.y = 1
    ring.scale.setScalar(1 + 0.046 * sin(6 * t))
    const idle = state === 'idle'
    const roaming = idle && m.waypoint
    const stunned = m.stun > 0
    face.geometry = stunned ? hurt : smile
    const attack = !stunned && state === 'aggro' ? Math.max(0, (m.cooldown - 1.09) / 0.29) : 0
    const bounce = stunned
      ? 0
      : roaming
        ? 0.48 * Math.abs(sin(m.stride * 5.2))
        : idle
          ? 0
          : Math.abs(sin(t * 7.3 + index))
    const breath = stunned
      ? 0
      : idle && !roaming
        ? 0.039 * sin(t * 3.57 + index * 1.9)
        : 0.12 * (bounce - 0.5)
    // Compress on impact, hold the tilt while stunned, then spring back.
    const recoil = stunned ? Math.min(1, (0.39 - hit) * 19, m.stun * 14) : 0
    const shake = recoil * 0.055 * sin((0.36 - hit) * 95)
    const size = 1.04
    body.scale.setScalar(size * (1 - breath * 0.57 + 0.08 * recoil))
    body.scale.y = size * (1 + breath - 0.22 * recoil)
    // Take the shortest turn into and out of a stroll. Face a hit immediately.
    const yaw = idle && !roaming ? rest + 0.086 * sin(t * 1.9 + index) : m.yaw
    const delta = yaw - body.rotation.y
    body.rotation.y +=
      Math.atan2(sin(delta), cos(delta)) * (idle ? 1 - Math.exp(-12 * (t - lastTime)) : 1)
    lastTime = t
    body.rotation.x = 0.12 * attack - 0.33 * recoil
    body.rotation.z = stunned
      ? shake + 0.1
      : roaming
        ? 0.1 * sin(m.stride * 5.2)
        : 0.042 * sin(t * 3.57 + index * 1.9)
    const offset = attack * 0.065 - recoil * 0.13
    body.position.set(
      sin(body.rotation.y) * offset,
      0.035 + 0.19 * bounce + 0.15 * recoil,
      cos(body.rotation.y) * offset,
    )
    shadow.scale.setScalar(size * (1 - bounce * 0.16))
  }
  return { root, body, animate }
}

import * as T from 'three'
import { PI, TAU, V, sin, cos, group, bake, ball, cyl, tube, rod, loop, shape, lathe } from './art.js'
const skin = 0xffdec0,
  pants = 0x492a59,
  hem = 0xa360ba,
  hair = 0x8451ce
// Tapered, overlapping locks with a painted highlight band.
function lock(p, a, b, c, d, width, color) {
  const path = new T.CubicBezierCurve3(...[a, b, c, d].map((pt) => new V(...pt)))
  const pos = [],
    idx = []
  for (let i = 0; i <= 12; i++) {
    const u = i / 12,
      center = path.getPoint(u),
      t = path.getTangent(u)
    const side = new V(t.y, -t.x, 0).normalize(),
      up = side.clone().cross(t).normalize()
    const w = width * (sin(u * PI) ** 0.73 + 0.015) * (1.34 - 0.64 * u)
    for (let j = 0; j < 10; j++) {
      const k = i * 10 + j,
        l = i * 10 + ((j + 1) % 10)
      pos.push(
        ...center
          .clone()
          .addScaledVector(side, cos((j * TAU) / 10) * w)
          .addScaledVector(up, sin((j * TAU) / 10) * w * 0.62)
          .toArray(),
      )
      if (i < 12) idx.push(k, k + 10, l, l, k + 10, l + 10)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  shape(
    p,
    g,
    (v, i) => (i >= 100 ? 0x743dc5 : i > 39 && i < 61 ? 0xc08aff : color),
    0,
    0,
    0,
    1,
    1,
    1,
    0.003,
  )
}
function head(p) {
  ball(p, skin, 0, -0.039, 0.016, 0.386, 0.351, 0.344, 0.009)
  ball(p, 0x6539ab, 0, 0.065, -0.079, 0.421, 0.416, 0.383, 0.012)
  ball(p, hair, 0, 0.156, -0.058, 0.43, 0.356, 0.371, 0.006)
  for (let s of [-1, 1]) {
    ball(p, skin, 0.364 * s, -0.111, 0, 0.067, 0.088, 0.044)
    const o = group(p, s * 0.15, -0.106, 0.315)
    o.rotation.y = 0.39 * s
    ball(o, 0xfff7ea, 0, 0, 0, 0.094, 0.097, 0.027)
    ball(o, 0x321923, -0.012 * s, 0.004, 0.014, 0.076, 0.095, 0.026)
    ball(o, 0x864228, -0.011 * s, -0.023, 0.021, 0.061, 0.064, 0.022)
    ball(o, 0x241422, -0.013 * s, 0.014, 0.028, 0.053, 0.065, 0.023)
    ball(o, 0xffffff, -0.039, 0.035, 0.047, 0.018)
    ball(o, 0xffc181, 0.022, -0.049, 0.04, 0.011)
    tube(
      o,
      0x291821,
      [
        [-0.089 * s, 0.039, 0.019],
        [-0.05 * s, 0.074, 0.034],
        [0.033 * s, 0.093, 0.027],
        [0.107 * s, 0.08, 0.009],
      ],
      0.017,
    )
    tube(
      o,
      0x39202b,
      [
        [-0.089 * s, 0.132, 0],
        [0, 0.168, 0.003],
        [0.078 * s, 0.175, -0.015],
      ],
      0.014,
    )
    ball(o, 0xf29f92, s * 0.062, -0.11, -0.031, 0.044, 0.016, 0.015)
    lock(
      p,
      [0, 0.497, 0],
      [s * 0.4, 0.48, 0.01],
      [s * 0.457, 0.124, 0.086],
      [s * 0.34, -0.188, 0.11],
      0.101,
      0x8249c1,
    )
    for (let k = 0; k < 4; k++)
      lock(
        p,
        [s * 0.03, 0.491, -0.08],
        [s * 0.42, 0.449, -0.19],
        [s * (0.52 - k * 0.095), 0.02, -0.164 - k * 0.079],
        [s * (0.31 - k * 0.088), -0.266 - 0.025 * k, -0.119 - k * 0.054],
        0.121,
        hair,
      )
  }
  tube(
    p,
    0x7d413c,
    [
      [-0.034, -0.255, 0.292],
      [0, -0.248, 0.294],
      [0.035, -0.255, 0.292],
    ],
    0.006,
  )
  rod(p, 0xc07162, [-0.155, -0.255, 0.258], [-0.16, -0.188, 0.302], 0.002, 0.012)
  lock(
    p,
    [0.05, 0.49, 0.04],
    [-0.291, 0.488, 0.12],
    [-0.47, 0.305, 0.07],
    [-0.45, 0.043, 0.139],
    0.097,
    0x8753d0,
  )
  lock(
    p,
    [0.02, 0.49, 0.025],
    [0.31, 0.45, 0.133],
    [0.43, 0.148, 0.127],
    [0.46, 0.052, 0.139],
    0.125,
    0x8551c8,
  )
  lock(
    p,
    [0.028, 0.493, 0.052],
    [-0.259, 0.433, 0.26],
    [-0.382, 0.184, 0.251],
    [-0.297, -0.016, 0.209],
    0.117,
    0x925ce1,
  )
  lock(
    p,
    [0.014, 0.489, 0.048],
    [-0.211, 0.377, 0.349],
    [-0.233, 0.12, 0.37],
    [-0.098, 0.016, 0.362],
    0.116,
    0x8651ca,
  )
  lock(
    p,
    [-0.005, 0.493, 0.045],
    [0.277, 0.437, 0.24],
    [0.28, 0.127, 0.322],
    [0.404, 0.045, 0.202],
    0.134,
    0x8853ce,
  )
  lock(
    p,
    [-0.013, 0.487, 0.061],
    [-0.072, 0.194, 0.456],
    [0.089, 0.027, 0.398],
    [0.248, 0.026, 0.297],
    0.151,
    0x965fe3,
  )
}
export function hero(scene) {
  const root = group(scene),
    body = group(root),
    torso = group()
  lathe(
    torso,
    skin,
    [
      [0.127, 0.482],
      [0.146, 0.595],
      [0.132, 0.734],
      [0.17, 0.87],
      [0.156, 0.939],
      [0.074, 0.992],
      [0.064, 1.12],
    ],
    0.006,
    null,
    24,
  ).scale.z = 0.78
  ball(torso, pants, 0, 0.54, 0, 0.177, 0.123, 0.139, 0.006)
  cyl(torso, pants, 0, 0.629, 0, 0.153, 0.164, 0.071, 24, 0.005).scale.z *= 0.86
  for (let s of [-1, 1]) {
    tube(
      torso,
      0xf5def4,
      [
        [0, 0.635, 0.136],
        [s * 0.047, 0.592, 0.145],
        [s * 0.043, 0.573, 0.149],
        [0, 0.631, 0.146],
        [s * 0.025, 0.529, 0.158],
      ],
      0.012,
    )
  }
  bake(torso, body)
  const face = group()
  head(face)
  const skull = bake(face, body, false)
  skull.scale.setScalar(1.06)
  skull.position.y = 1.371
  skull.rotation.x = -0.24
  const limbs = []
  for (let s of [-1, 1]) {
    const limb = (x, y, fn) => {
      const p = group()
      fn(p)
      const o = bake(p, body)
      o.position.set(s * x, y, 0)
      return o
    }
    const arm = limb(0.157, 0.901, (p) => {
      ball(p, skin, 0, 0, 0, 0.074, 0.071, 0.072)
      rod(p, skin, [0, 0, 0], [s * 0.118, -0.294, 0.011], 0.067, 0.053, 12, 0.005)
      ball(p, skin, s * 0.128, -0.327, 0.014, 0.073, 0.078, 0.077, 0.005)
      ball(p, skin, s * 0.096, -0.324, 0.072, 0.034, 0.041, 0.036)
    })
    const thigh = limb(0.087, 0.52, (p) => {
      cyl(p, pants, 0, -0.069, 0, 0.089, 0.118, 0.227, 18, 0.005)
      for (let y of [-0.189, -0.149]) cyl(p, hem, 0, y, 0, 0.119, 0.121, 0.025, 18, 0.003)
    })
    const shin = limb(0.087, 0.31, (p) => {
      cyl(p, skin, 0, -0.085, 0, 0.068, 0.056, 0.259, 12, 0.006)
      ball(p, skin, 0, -0.244, 0.039, 0.075, 0.061, 0.122, 0.006)
    })
    thigh.add(shin)
    shin.position.set(0, -0.21, 0)
    limbs.push({ s, arm, thigh, shin })
  }
  root.rotation.y = PI / 4
  return {
    root,
    animate(t, run) {
      const f = sin(t * 13.8)
      body.position.y = run ? 0.091 * Math.abs(f) : 0.004 * sin(t * 3)
      body.rotation.x = run ? 0.141 : 0
      body.position.z = run ? -0.071 : 0
      skull.position.y = 1.371 + (run ? 0.011 * cos(t * 27.6) : 0.015 * sin(t * 3))
      skull.rotation.x = run ? -0.25 : -0.28 + 0.032 * sin(t * 2)
      for (const { s, arm, thigh, shin } of limbs) {
        arm.rotation.x = run ? s * f * 1.16 : 0.061 * sin(t * 3)
        arm.rotation.z = s * (run ? 0.097 : 0.022 * sin(t * 3))
        thigh.rotation.x = run ? -s * f * 0.94 - 0.16 : 0
        thigh.rotation.z = s * 0.096
        shin.rotation.x = run ? Math.max(0, -s * cos(t * 13.8)) * 0.99 : 0
      }
    },
  }
}

import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js'
import * as T from 'three'
import {
  PI,
  TAU,
  V,
  sin,
  cos,
  sqrt,
  r,
  rand,
  pick,
  group,
  bake,
  ball,
  box,
  cyl,
  rod,
  tube,
  loop,
  lathe,
  shape,
} from '../art.js'
import { ao, road, waterAt, bridge, ground } from './terrain.js'
const oak = 0x9b5227,
  dark = 0x592c20,
  trim = 0xd38b37,
  gold = 0xffc335,
  cream = 0xffe6b9
const caps = [
  [0x882413, 0xdc390d, 0xf85a0a, 0xff7811, 0xff9620, 0xffcc37],
  [0xae590a, 0xf49a05, 0xffbf04, 0xffd817, 0xffe944, 0xfff590],
  [0x932021, 0xd82415, 0xf43a14, 0xff5018, 0xff6733, 0xffda87],
]
const greens = [0x489429, 0x71ae1b, 0x97cb21, 0x39842a, 0x5ca023]
const petals = [0xff64a2, 0xfffbe7, 0xffbb11, 0xb477ff, 0xff747e]
function bloom(p, x, y, z, size, color) {
  const o = group(p, x, y, z)
  o.rotation.set(-rand(0.4, 1.4), rand(-0.6, 0.6), r() * PI)
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    ball(o, color, cos(a) * size * 0.57, sin(a) * size * 0.57, 0, size * 0.52, size * 0.47, size * 0.3)
  }
  ball(o, 0xffbc16, 0, 0, size * 0.24, size * 0.42, size * 0.42, size * 0.34)
}
function leaf(p, x, y, z, a, h, color) {
  const o = group(p, x, y, z)
  o.rotation.y = a
  shape(o, blade, color, 0, h * 0.35, h * 0.34, h * 0.42, h * 0.58, h * 0.41).rotation.x = 0.83
}
function tuft(p, x, y, z, h, flowers = false) {
  for (let n = 0; n < 5; n++) leaf(p, x, y, z, n * 1.05, h * rand(0.56, 1.1), pick(greens))
  if (flowers) bloom(p, x, y + h * 0.82, z, h * 0.36, pick(petals))
}
function shroom(p, x, z, h, type = 0) {
  const colors = caps[type],
    y = h * 0.66
  cyl(p, cream, x, y * 0.5, z, h * 0.15, h * 0.21, y, 9, 0.01)
  ball(p, 0xffc598, x, y * 0.94, z, h * 0.45, h * 0.14, h * 0.45)
  ball(p, colors[2], x, y, z, h * 0.49, h * 0.39, h * 0.49, 0.013)
  for (let j = 0; j < 4; j++)
    ball(
      p,
      colors[5],
      x + cos(j * 1.58) * h * 0.35,
      y + h * 0.247,
      z + sin(j * 1.58) * h * 0.35,
      h * 0.077,
    )
}
// The same organic profile drives the eave, the top and its painted spots.
function cap(p, type) {
  const cols = caps[type]
  function point(a, t, offset = 0) {
    const radius = 3.18 * cos(t) * (1 + 0.035 * sin(a * 3 + 0.5) + 0.022 * cos(a * 5))
    const wave = (0.08 * sin(3 * a) + 0.055 * cos(5 * a) + 0.16 * cos(a * 2)) * cos(t)
    const h = 1.92 * sin(t) ** 1.37 + 0.27 * sin(t * 2) + wave
    return [radius * sin(a) - 0.25 * sin(t) ** 2, 3.65 + h + offset, radius * cos(a)]
  }
  function surface(fn, col, n, m, ink = 0) {
    const geo = new ParametricGeometry((u, v, w) => w.set(...fn(u, v)), n, m)
    if (ink) {
      for (let i = 0; i <= n; i++) geo.attributes.normal.setXYZ(m * (n + 1) + i, 0, 1, 0)
    }
    shape(p, geo, col, 0, 0, 0, 1, 1, 1, ink)
  }
  surface(
    (u, v) => point(u * TAU, v * PI * 0.49999),
    (v) => cols[v.y < 3.76 ? 1 : v.y < 4.16 ? 2 : v.y < 4.88 ? 3 : 4],
    84,
    28,
    0.027,
  )
  const sections = [
    [2.08, -0.26],
    [2.17, -0.27],
    [2.31, -0.23],
    [2.86, -0.17],
    [3.04, -0.2],
    [3.15, -0.16],
    [3.2, -0.07],
    [3.18, 0],
  ]
  lathe(
    p,
    (v, i) => [dark, dark, oak, 0xad5620, cols[0], cols[0], cols[1], cols[1]][i % 8],
    sections,
    0.018,
    (v, a, j) => {
      const [x, y, z] = point(a, 0)
      v.set(
        (x * sections[j][0]) / 3.18,
        3.65 + sections[j][1] + ((y - 3.65) * j) / 7,
        (z * sections[j][0]) / 3.18,
      )
    },
    84,
  )
  for (let j = 0; j < 50; j++) {
    const a = (TAU * j) / 50,
      [x, y, z] = point(a, 0)
    rod(p, 0x753918, [x * 0.68, 3.4, z * 0.68], [x * 0.94, y - 0.175, z * 0.94], 0.028, 0.037, 5)
  }
  for (const [cnt, t0, phase] of [
    [10, 0.42, 0.1],
    [7, 0.88, 0.46],
    [3, 1.31, 0.22],
  ]) {
    for (let j = 0; j < cnt; j++) {
      const a = (TAU * j) / cnt + phase,
        t = t0 + rand(-0.085, 0.086),
        size = rand(0.16, 0.44)
      surface(
        (u, v) =>
          point(
            a + (cos(TAU * u) * size * (1 - v * 0.999)) / (3.16 * cos(t)),
            t + (sin(TAU * u) * size * (1 - v * 0.999)) / 2.75,
            0.016,
          ),
        cols[5],
        22,
        4,
      )
    }
  }
}
function arch(p, c, w, h, z, ink = 0) {
  const path = new T.Shape()
  path.moveTo(-w, 0)
  path.lineTo(w, 0)
  path.lineTo(w, h)
  path.absarc(0, h, w, 0, PI, false)
  path.closePath()
  const g = new T.ExtrudeGeometry(path, {
    depth: 0.065,
    bevelSize: 0.016,
    bevelThickness: 0.015,
    bevelSegments: 2,
  })
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
  shape(p, g, c, 0, 0, z, 1, 1, 1, ink)
}
function frame(p, c, w, h, z, t) {
  const pts = [
    [-w, 0, z],
    [-w, h * 0.68, z],
  ]
  for (let i = 0; i <= 14; i++) pts.push([-w * cos((i * PI) / 14), h + w * sin((i * PI) / 14), z])
  pts.push([w, h * 0.68, z], [w, 0, z])
  tube(p, c, pts, t, 0.009, 32)
}
function windowBox(p, y, z, flowers = true) {
  const o = group(p, 0, y, z)
  arch(o, dark, 0.49, 0.58, 0, 0.013)
  arch(o, 0x392326, 0.405, 0.58, 0.075)
  arch(o, 0x34708b, 0.34, 0.57, 0.15)
  frame(o, trim, 0.425, 0.58, 0.16, 0.058)
  box(o, oak, 0, 0.46, 0.254, 0.07, 0.93, 0.058, 0.009)
  box(o, oak, 0, 0.49, 0.25, 0.74, 0.065, 0.064)
  box(o, 0xffcf72, 0, -0.02, 0.19, 1.18, 0.13, 0.41, 0.019)
  for (let i of [-1, 1]) box(o, dark, 0.345 * i, -0.14, 0.18, 0.11, 0.25, 0.21)
  if (flowers) {
    box(o, oak, 0, 0.08, 0.31, 0.92, 0.21, 0.31, 0.015)
    for (let i = 0; i < 5; i++) tuft(o, (i - 2) * 0.175, 0.18, 0.36, 0.27, true)
  }
}
function door(p, type) {
  const o = group(p, 0, 0.08, 2.08)
  arch(o, dark, 0.87, 1.23, 0, 0.024)
  arch(o, 0x813d1b, 0.73, 1.23, 0.09)
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.2,
      h = 1.21 + sqrt(0.72 ** 2 - x * x)
    box(o, j % 2 ? 0x994b23 : 0x8b401d, x, h * 0.5, 0.17, 0.19, h, 0.045)
  }
  frame(o, trim, 0.806, 1.23, 0.156, 0.105)
  frame(o, 0x5c2a19, 0.716, 1.23, 0.205, 0.036)
  for (let sign of [-1, 1]) {
    const x = 0.85 * sign
    box(o, 0xe3ac58, x, 0.16, 0.16, 0.34, 0.39, 0.3, 0.016)
    for (let y of [0.37, 1.22]) box(o, oak, x, y, 0.16, 0.32, 0.13, 0.3, 0.012)
  }
  ball(o, 0x42252a, 0, 1.36, 0.202, 0.306, 0.305, 0.045)
  loop(o, 0xf3ad3e, 0, 1.36, 0.24, 0.295, 0.052, 0.013)
  box(o, trim, 0, 1.36, 0.245, 0.037, 0.53, 0.05)
  box(o, trim, 0, 1.36, 0.245, 0.53, 0.037, 0.05)
  for (let y of [0.36, 1]) {
    box(o, dark, -0.48, y, 0.235, 0.47, 0.086, 0.065, 0.007)
    ball(o, gold, -0.36, y, 0.275, 0.037)
  }
  ball(o, dark, 0.46, 0.77, 0.22, 0.099)
  ball(o, gold, 0.47, 0.79, 0.31, 0.089)
  box(o, 0xcca26b, 0, -0.018, 0.36, 2.24, 0.18, 0.83, 0.018)
  box(o, 0xffdf9d, 0, 0.069, 0.36, 2.25, 0.06, 0.82)
  // Rolled, swept canopy.
  const col = caps[type]
  const canopy = new ParametricGeometry(
    (u, v, target) => {
      const x = 1 - u * 2
      const y = 2.27 + 0.53 * cos(PI * x * 0.92) - 0.23 * v + 0.08 * cos(PI * v)
      target.set(x * (1.04 + 0.32 * v), y, -0.42 + 1.33 * v + 0.16 * cos(PI * x * 0.5))
    },
    32,
    12,
  )
  shape(o, canopy, (v) => (v.y > 2.38 ? col[4] : col[2]), 0, 0, 0, 1, 1, 1, 0.028)
  const pts = []
  for (let i = 0; i <= 20; i++)
    pts.push(
      new V()
        .fromBufferAttribute(canopy.attributes.position, 12 * 33 + Math.round((32 * i) / 20))
        .toArray(),
    )
  tube(o, col[1], pts, 0.119, 0.018, 48)
  tube(
    o,
    dark,
    pts.map(([x, y, z]) => [x, y - 0.09, z - 0.09]),
    0.104,
    0,
    42,
  )
  const lantern = group(o, -1.25, 1.22, -0.04)
  box(lantern, dark, 0, 0.67, 0, 0.09, 0.11, 0.74)
  cyl(lantern, 0xffeb7b, 0, 0.34, 0.3, 0.15, 0.12, 0.35, 7)
  cyl(lantern, oak, 0, 0.59, 0.3, 0.06, 0.235, 0.15, 7, 0.013)
  cyl(lantern, dark, 0, 0.117, 0.3, 0.15, 0.09, 0.086, 7)
  for (let i = 0; i < 4; i++)
    box(
      lantern,
      dark,
      0.101 * cos((i * PI) / 2),
      0.34,
      0.3 + 0.101 * sin((i * PI) / 2),
      0.027,
      0.35,
      0.027,
    )
}
function vines(p, a) {
  const o = group(p)
  o.rotation.y = a
  const xyz = (t) => [0.24 * sin(t * 8), 3.42 - t * 1.94, 2.16 - 0.12 * (1 - t)]
  tube(
    o,
    0x406526,
    Array.from({ length: 10 }, (_, j) => xyz(j / 9)),
    0.04,
  )
  for (let i = 0; i < 16; i++) {
    const [x, y, z] = xyz(i / 16)
    leaf(o, x, y, z, rand(-1.3, 1.3), rand(0.24, 0.43), pick(greens))
    if (i % 4 === 2) bloom(o, x, y, z + 0.2, 0.158, pick(petals))
  }
}
function house(p, type, mill) {
  const cols = caps[type]
  lathe(
    p,
    (v) => (v.y < 0.29 ? 0xac8566 : v.y > 2.98 ? 0xf3c58e : cream),
    [
      [2.23, 0],
      [2.24, 0.28],
      [2.18, 0.33],
      [2.04, 1.85],
      [2, 2.89],
      [2.08, 3.33],
      [2.1, 3.52],
      [0, 3.52],
    ],
    0.023,
  )
  for (let j = 0; j < 25; j++) {
    const o = group(p)
    o.rotation.y = (TAU * j) / 25
    box(o, pick([0xbf997a, 0xe9c397, 0xc69e7b]), 0, 0.2, 2.21, 0.55, 0.33, 0.108, 0.01)
  }
  for (let j = 0; j < 46; j++) {
    const o = group(p)
    o.rotation.y = r() * TAU
    const y = rand(0.42, 3)
    box(o, pick([0xffe2b9, 0xe0bd96, 0xe5b895]), 0, y, 2.226 - 0.077 * y, 0.35, 0.15, 0.044)
  }
  for (let y of [3.16, 3.35]) cyl(p, dark, 0, y, 0, 2.14, 2.12, 0.14, 48, 0.015)
  cap(p, type)
  door(p, type)
  for (let a of [1, -1, 2.45, -2.45]) {
    const o = group(p)
    o.rotation.y = a
    windowBox(o, 1.02, 2.05)
  }
  for (let a of [-0.63, 1.46, -1.68, 0.55]) vines(p, a)
  if (!mill) {
    const dormer = group(p)
    dormer.rotation.y = type ? 0.19 : -0.19
    const o = group(dormer, 0, 3.68, 3.14)
    o.scale.setScalar(0.95)
    arch(o, oak, 0.61, 0.55, 0)
    box(o, oak, 0, 0.45, -0.24, 1.17, 1, 0.51)
    frame(o, cols[3], 0.65, 0.58, -0.02, 0.175)
    windowBox(o, 0, 0.018, false)
    const pipe = group(p, type ? -1.61 : 1.54, 4.77, -0.65)
    pipe.rotation.z = type ? 0.21 : -0.16
    cyl(pipe, oak, 0, 0.46, 0, 0.29, 0.38, 1.65, 12, 0.022)
    for (let h of [0.55, 1.06]) cyl(pipe, 0x534041, 0, h, 0, 0.36, 0.37, 0.13, 12, 0.012)
    cyl(pipe, 0xc17a43, 0, 1.31, 0, 0.425, 0.41, 0.18, 12, 0.024)
    cyl(pipe, dark, 0, 1.409, 0, 0.32, 0.32, 0.02)
  }
}
function blades(scene, x, y, z, angle) {
  const b = group()
  for (let j = 0; j < 4; j++) {
    const o = group(b)
    o.rotation.z = (j * PI) / 2
    box(o, dark, 0, 1.35, 0, 0.11, 2.74, 0.12, 0.017)
    box(o, 0xffedbb, 0.33, 1.66, 0, 0.61, 1.84, 0.069, 0.018)
    for (let i = 0; i <= 5; i++) box(o, oak, 0.33, 0.74 + i * 0.37, 0.049, 0.65, 0.045, 0.06)
    box(o, oak, 0.65, 1.67, 0, 0.063, 1.92, 0.11)
  }
  cyl(b, oak, 0, 0, 0, 0.33, 0.34, 0.49, 16, 0.012).rotation.x = PI / 2
  ball(b, gold, 0, 0, 0.27, 0.18)
  const base = group(scene, x, y, z)
  base.rotation.y = angle
  return bake(b, base, false)
}
function mailbox(p) {
  box(p, oak, 0, 0.6, 0, 0.16, 1.24, 0.16, 0.013)
  box(p, dark, 0, 1.16, 0, 0.76, 0.11, 0.93)
  box(p, 0xd72519, 0, 1.38, 0, 0.66, 0.37, 0.84, 0.015)
  cyl(p, 0xf33c1f, 0, 1.55, 0, 0.333, 0.333, 0.87, 20, 0.016).rotation.x = PI / 2
  box(p, 0x582423, 0, 1.57, 0.446, 0.455, 0.086, 0.029)
  box(p, 0xffedc2, 0, 1.36, 0.451, 0.32, 0.16, 0.024)
  for (let s of [-1, 1]) rod(p, oak, [s * 0.15, 1.44, 0.47], [0, 1.35, 0.47], 0.014)
  box(p, 0xb31713, 0.37, 1.68, 0, 0.062, 0.66, 0.062)
  box(p, 0xf43522, 0.37, 1.96, 0.13, 0.085, 0.18, 0.28)
  ball(p, gold, 0.4, 1.39, 0, 0.066)
}
function signpost(p) {
  cyl(p, oak, 0, 1, 0, 0.114, 0.154, 2.25, 9, 0.015)
  for (let j of [1, -1]) {
    const h = 1.53 + 0.3 * j
    const o = group(p, 0, h, 0.12)
    o.rotation.z = j * 0.067
    box(o, dark, 0, 0, 0, 1.57, 0.44, 0.124, 0.025)
    box(o, j == 1 ? 0xda8534 : 0xb26a2a, 0, 0, 0.065, 1.55, 0.38, 0.076)
    for (let k of [-1, 1])
      box(o, 0xffecae, 0.49 * j, 0.065 * k, 0.121, 0.255, 0.067, 0.04).rotation.z = -j * k * 0.59
    box(o, 0xffecae, 0.29 * j, 0, 0.12, 0.53, 0.061, 0.036)
    if (j === 1) {
      ball(o, cream, -0.38, -0.038, 0.118, 0.098, 0.104, 0.035)
      ball(o, 0xf8390e, -0.38, 0.053, 0.135, 0.177, 0.096, 0.04, 0.009)
      ball(o, cream, -0.417, 0.081, 0.171, 0.043)
    } else {
      for (let k = 0; k < 3; k++)
        box(o, 0xffe4b7, 0.36, 0.025, 0.14, 0.06, 0.31, 0.032).rotation.z = (k * PI) / 3
    }
  }
  ball(p, 0xe5440d, 0, 2.17, 0, 0.29, 0.18, 0.29, 0.013)
  ball(p, 0xffd439, -0.07, 2.284, 0.12, 0.077)
}
function fence(p, len) {
  for (let j = 0; j <= len; j++) {
    box(p, 0xb3723d, j, 0.47, 0, 0.157, 1, 0.175, 0.015)
    cyl(p, 0xe9ad67, j, 1.024, 0, 0.059, 0.13, 0.152, 4).rotation.y = 0.785
    if (j === len) break
    for (let h of [0.32, 0.73]) box(p, 0xdb9048, j + 0.5, h, 0, 0.94, 0.138, 0.108, 0.013)
    for (let h of [0.32, 0.73]) ball(p, dark, j, h, 0.095, 0.028)
  }
}
function hay(p) {
  for (let j = 0; j < 3; j++) {
    const o = group(p, j === 2 ? 0 : j - 0.5, 0.39 + (j === 2 ? 0.74 : 0), 0)
    box(o, 0xefad27, 0, 0, 0, 0.992, 0.742, 0.92, 0.022)
    for (let i = 0; i < 36; i++) {
      const x = rand(-0.46, 0.46)
      box(
        o,
        pick([0xffe48a, 0xe7a427, 0xffd044]),
        x,
        rand(-0.34, 0.34),
        0.47,
        rand(0.07, 0.17),
        0.032,
        0.024,
      ).rotation.z = rand(-0.6, 0.6)
      box(o, 0xffd654, x, 0.377, 0, 0.04, 0.05, 0.93)
    }
    for (let s of [-1, 1]) box(o, 0x87532b, s * 0.32, 0, 0, 0.073, 0.79, 0.99, 0.009)
  }
}
function cow(p) {
  for (let s of [-1, 1])
    for (let k of [-1, 1]) {
      cyl(p, cream, s * 0.36, 0.42, k * 0.57, 0.133, 0.11, 0.77)
      cyl(p, dark, s * 0.36, 0.143, k * 0.57, 0.116, 0.115, 0.19)
    }
  ball(p, 0xfff8e9, 0, 0.95, 0, 0.67, 0.65, 1, 0.02)
  for (let s of [-1, 1]) {
    ball(p, 0x644c42, s * 0.504, 1.09, -0.24, 0.199, 0.338, 0.384)
    ball(p, 0x553d34, s * 0.57, 1.45, 0.713, 0.224, 0.103, 0.146, 0.013).rotation.z = 0.21 * s
    rod(p, cream, [s * 0.33, 1.56, 0.72], [s * 0.48, 1.86, 0.72], 0.1, 0.015, 8, 0.013)
  }
  ball(p, 0x574035, 0, 1.453, -0.33, 0.46, 0.14, 0.41)
  ball(p, 0xfff8ee, 0, 1.197, 0.827, 0.56, 0.545, 0.47, 0.016)
  ball(p, 0x5e4740, -0.228, 1.416, 1.142, 0.217, 0.238, 0.125)
  ball(p, 0xffb7a5, 0, 1.01, 1.182, 0.552, 0.295, 0.308, 0.014)
  for (let s of [-1, 1]) {
    ball(p, dark, s * 0.205, 0.99, 1.467, 0.062, 0.046, 0.03)
    ball(p, 0x251720, s * 0.239, 1.344, 1.257, 0.051, 0.083, 0.044)
  }
  tube(
    p,
    0x634228,
    [
      [0, 1.2, -0.93],
      [0.07, 0.59, -1.13],
      [0.213, 0.48, -1.18],
    ],
    0.042,
  )
  ball(p, dark, 0.209, 0.47, -1.18, 0.09, 0.15, 0.09)
}
function tree(p) {
  cyl(p, 0xffffdb, 0, 1.63, 0, 0.147, 0.35, 3.27, 11, 0.021)
  for (let j = 0; j < 8; j++) box(p, 0x86673f, 0, rand(0.2, 2.6), 0.253, rand(0.16, 0.32), 0.035, 0.056)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1
    rod(p, 0xfff9e4, [0, 1.14 + i * 0.4, 0], [sin(a) * 0.99, 3, cos(a) * 0.99], 0.18, 0.075, 8, 0.014)
  }
  crown(p, 0, 3.73, 0, 1.94)
}
const blade = new T.BufferGeometry()
blade.setAttribute(
  'position',
  new T.Float32BufferAttribute([0, -1, 0, 0.54, 0.18, 0, 0, 1, 0, -0.52, 0.29, 0, 0, 0, 0.33], 3),
)
blade.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
blade.computeVertexNormals()
const puff = new T.DodecahedronGeometry(1, 0)
puff.setIndex(Array.from({ length: puff.attributes.position.count }, (_, i) => i))
function crown(p, x, y, z, h) {
  const levels = [0x165927, 0x287c22, 0x4da322, 0x7cbd20, 0x9dd22e]
  const count = h > 1 ? 16 : 7
  for (let i = 0; i < count; i++) {
    const a = i * 2.41,
      k = i / count,
      R = sqrt(1 - k * k) * 0.648,
      t = h * rand(0.38, 0.59)
    const o = shape(
      p,
      puff,
      (v) => levels[Math.max(0, Math.min(4, Math.floor((v.y * 0.52 + k) * 3.5 + 0.58)))],
      x + h * R * cos(a),
      y + h * (k - 0.4),
      z + h * R * sin(a),
      t,
      t,
      t,
      0.009,
    )
    o.rotation.y = a
  }
  for (let j = 0; j < (h > 1 ? 94 : 0); j++) {
    const a = r() * TAU,
      k = r(),
      R = sqrt(1 - k * k) * (0.865 + 0.25 * r())
    const xx = x + h * R * cos(a),
      zz = z + h * R * sin(a),
      yy = y + h * (k - 0.34)
    if (h > 1) {
      const tone = levels[Math.floor(k * 3.94) + 1]
      const cl = shape(p, puff, tone, xx, yy, zz, 0.166 * h, 0.147 * h, 0.194 * h)
      cl.rotation.y = a
      for (let f = 0; f < 3; f++) {
        const x1 = xx + rand(-0.26, 0.26),
          z1 = zz + rand(-0.19, 0.19)
        const l = shape(
          p,
          blade,
          levels[Math.min(4, Math.floor(k * 4) + pick([1, 2]))],
          x1,
          yy + 0.18,
          z1,
          0.17,
          0.14,
          0.15,
        )
        l.rotation.set(-0.78, rand(-1.3, 1.3), rand(-3, 3))
      }
    }
  }
}
export function village(scene) {
  const blocks = [],
    props = [],
    houses = [],
    motors = [],
    smoke = []
  function obstacle(x, z, rad) {
    blocks.push({ x, z, rad })
  }
  function place(f, x, z, angle, rad, size = 1, height = 0) {
    const p = group()
    f(p)
    const obj = bake(p, scene)
    obj.position.set(x, 0, z)
    obj.rotation.y = angle
    obj.scale.setScalar(size)
    if (rad) {
      obstacle(x, z, rad)
      ao(x, z, rad * 1.57)
    }
    if (height) props.push({ obj, x, z, rad, height })
    return obj
  }
  function home(x, z, angle, type, size = 1, mill = false) {
    const o = place((p) => house(p, type, mill), x, z, angle, 2.24 * size, size, 5.7 * size)
    houses.push({ x, z, type, size })
    const local = (a, b) => [
      x + (a * cos(angle) + b * sin(angle)) * size,
      z + (-a * sin(angle) + b * cos(angle)) * size,
    ]
    if (mill) {
      const m = blades(o, 0, 3.23, 3.45, 0)
      motors.push(m)
    } else {
      const chimney = o.localToWorld(new V(type ? -1.94 : 1.8, 6.21, -0.62))
      smoke.push(chimney)
    }
    for (let j of [-1, 1]) {
      let [u, v] = local(1.85 * j, 1.9)
      const g = group()
      for (let k = 0; k < 11; k++)
        tuft(g, rand(-0.82, 0.82), 0, rand(-0.26, 0.26), rand(0.38, 0.77), true)
      for (let k = 0; k < 3; k++) shroom(g, -0.42 + k * 0.38, 0.4, rand(0.32, 0.64), k % 2 ? 1 : 2)
      const b = bake(g, scene)
      b.rotation.y = angle + 0.7 * j
      b.position.set(u, 0, v)
      ao(u, v, 1.05)
    }
  }
  home(-6.25, 2.62, 1.112, 1)
  home(2.6, -6.36, 0.47, 0)
  home(-9.15, -9.15, 0.785, 2, 1.02, true)
  home(-10.7, 10.9, 1.78, 0, 0.99)
  home(19, -8.73, -0.75, 1, 1.12, true)
  home(18.23, 9.24, -1.89, 2, 0.94)
  place(mailbox, -3.14, 2.19, 0.96, 0.42, 0.91)
  place(mailbox, 5.43, -4.15, 0.65, 0.4, 0.93)
  place(signpost, 3.45, 3.41, 0.785, 0.32, 1, 2.2)
  place(cow, -3.53, -4.76, 1.37, 0.9, 1, 1.8)
  place(hay, -5.45, -3.19, 0.79, 1, 1.13, 1.75)
  place(hay, 15.66, 4.5, 0.11, 1)
  function rail(x, z, angle, len) {
    place((p) => fence(p, len), x, z, angle, 0)
    for (let j = 0; j <= len * 2; j++)
      obstacle(x + j * 0.5 * cos(angle), z - j * 0.5 * sin(angle), 0.215)
  }
  rail(-6.58, -2.22, 0, 4)
  rail(-2.54, -7.3, -PI / 2, 5)
  rail(-2.58, 4.3, -PI / 2, 4)
  rail(4.05, -2.66, 0, 3)
  rail(4.31, 3.1, 0, 3)
  rail(3.07, 4.46, -PI / 2, 4)
  rail(15.5, 2.27, -PI / 2, 5)
  for (let [x, z, k] of [
    [-10, 3, 1.18],
    [-6.65, 8.68, 0.84],
    [-4.4, 11.8, 1.14],
    [3.47, -10.58, 1.23],
    [7.87, -7.2, 0.85],
    [-3.8, -8.07, 0.9],
    [-9.52, -3.88, 1.02],
    [7, 9.84, 0.7],
    [3.58, 13.84, 1.06],
    [6.66, -12, 1.22],
    [14.94, -5.17, 1.16],
    [15.4, 9.68, 1.15],
    [22, 6.1, 1.21],
    [-12, -6, 1],
    [-12, 6.74, 1.22],
    [-12.08, -12, 1.3],
  ])
    place(tree, x, z, r() * PI, 0.42, k, 5.77 * k)
  bridge(scene)
  // Garden beds and wildflowers are distributed in local batches for culling.
  for (let i = -20; i < 28; i += 6)
    for (let j = -20; j < 20; j += 6) {
      const p = group()
      for (let k = 0; k < 70; k++) {
        const x = i + r() * 6,
          z = j + r() * 6
        if (
          road(x, z) < rand(1.86, 2.33) ||
          (x > 8.54 && x < 13.8) ||
          blocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.rad)
        )
          continue
        const a = r()
        if (a < 0.043) {
          const h = rand(0.39, 0.85)
          crown(p, x, h * 0.31, z, h)
          ao(x, z, h * 1.36)
        } else if (a < 0.077) {
          shroom(p, x, z, rand(0.3, 0.77), pick([0, 1, 2]))
          shroom(p, x + 0.24, z + 0.18, 0.26, 0)
          ao(x, z, 0.45)
        } else if (a < 0.12) {
          ball(p, pick([0xbdb497, 0xd4cfad, 0x969986]), x, 0.069, z, 0.315, 0.23, 0.256, 0.011)
          ao(x, z, 0.47)
        } else if (a < 0.49) {
          tuft(p, x, 0, z, rand(0.16, 0.47), true)
          ao(x, z, 0.28, 0.28, 0.29)
        } else {
          for (let n = 0; n < 4; n++)
            rod(
              p,
              pick([0xc4df28, 0x78b219, 0x6ca216, 0xa7da24]),
              [x, -0.03, z],
              [x + rand(-0.17, 0.17), rand(0.096, 0.27), z + rand(-0.14, 0.14)],
              0.045,
              0.002,
              3,
            )
        }
      }
      bake(p, scene, false)
    }
  const bed = group()
  for (let j = 0; j < 115; j++) {
    const a = rand(0, TAU),
      t = rand(0.34, 1.64)
    tuft(bed, 4.41 + t * cos(a), 0, 4.37 + t * sin(a), rand(0.3, 0.64), true)
  }
  for (let [x, z, h] of [
    [3.39, 4, 0.94],
    [4.46, 3.56, 0.75],
    [4.98, 3.57, 0.43],
    [3.6, 4.81, 0.45],
    [5.65, 4, 1.26],
    [3.3, 5.9, 0.74],
  ])
    shroom(bed, x, z, h, h > 0.9 ? 0 : 1)
  bake(bed, scene)
  // Use shared meshes for the distant birches along the edge.
  const birch = group()
  tree(birch)
  const original = bake(birch, null)
  function borderTree(x, z, scale) {
    const obj = original.clone()
    obj.position.set(x, 0, z)
    obj.rotation.y = r() * TAU
    obj.scale.setScalar(scale)
    props.push({ obj, x, z, rad: 0.42, height: 5.8 * scale })
    scene.add(obj)
  }
  for (let i = -19; i < 27; i += 2.5)
    if (i < 8 || i > 14) {
      borderTree(i, -19.55, rand(1.17, 1.52))
      if (i < 4 || i > 16) borderTree(i, 19, rand(0.68, 0.89))
    }
  for (let j = -17; j < 18; j += 2.73) {
    borderTree(-19.6, j, rand(0.97, 1.36))
    if (Math.abs(j) > 3) borderTree(26.8, j, rand(0.63, 0.9))
  }
  for (let side = 0; side < 4; side++) {
    const length = side < 2 ? 48 : 40
    const rim = group()
    for (let j = 0; j < length; j += 0.59) {
      if (side < 2 && j > 29 && j < 33.6) continue
      const x = side < 2 ? j - 20 : side === 2 ? -20 : 28,
        z = side > 1 ? j - 20 : side === 0 ? -20 : 20
      ball(rim, pick([0xc7c9be, 0xbbafa7, 0x969090, 0xc0b197]), x, -0.42, z, 0.51, 0.45, 0.46, 0.012)
      ball(rim, 0x8bc43b, x, -0.106, z, 0.46, 0.18, 0.45)
      if (r() > 0.67) tuft(rim, x, 0.07, z, 0.51, true)
    }
    bake(rim, scene, false)
  }
  const time = ground(scene)
  return { blocks, props, houses, motors, smoke, time }
}

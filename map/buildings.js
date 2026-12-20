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
  ball,
  box,
  cyl,
  rod,
  tube,
  loop,
  lathe,
  shape,
} from '../art.js'
import { caps, greens, petals, leaf, bloom, tuft } from './garden.js'
const oak = 0x9b5227,
  dark = 0x592c20,
  trim = 0xd38b37,
  gold = 0xffc335,
  cream = 0xffe6b9
// The same organic profile drives the eave, the top and its painted spots.
function roofPoint(type, a, t, offset = 0) {
  const radius = 3.18 * cos(t) * (1 + 0.035 * sin(a * 3 + 0.5) + 0.022 * cos(a * 5))
  const wave = (0.08 * sin(3 * a) + 0.055 * cos(5 * a) + 0.16 * cos(a * 2)) * cos(t)
  const lift = type === 3 ? (0.44 * cos(3 * a + 1.25) + 0.16 * sin(2 * a)) * cos(t) ** 6 : 0
  const h = lift + 1.92 * sin(t) ** 1.37 + 0.27 * sin(t * 2) + wave
  return [radius * sin(a) - 0.25 * sin(t) ** 2, 3.65 + h + offset, radius * cos(a)]
}
function cap(p, type, spotted = true) {
  const cols = caps[type]
  const point = (a, t, offset) => roofPoint(type, a, t, offset)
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
  if (!spotted) return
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
function door(p, type, roundAwning = false) {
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
  if (!roundAwning) {
    box(o, trim, 0, 1.36, 0.245, 0.037, 0.53, 0.05)
    box(o, trim, 0, 1.36, 0.245, 0.53, 0.037, 0.05)
  }
  for (let y of [0.36, 1]) {
    box(o, dark, -0.48, y, 0.235, 0.47, 0.086, 0.065, 0.007)
    ball(o, gold, -0.36, y, 0.275, 0.037)
  }
  ball(o, dark, 0.46, 0.77, 0.22, 0.099)
  ball(o, gold, 0.47, 0.79, 0.31, 0.089)
  box(o, 0xcca26b, 0, -0.018, 0.36, 2.24, 0.18, 0.83, 0.018)
  box(o, 0xffdf9d, 0, 0.069, 0.36, 2.25, 0.06, 0.82)
  if (roundAwning) {
    ball(o, 0xff7216, 0, 2.29, 0.12, 1.13, 0.56, 0.84, 0.021)
    ball(o, 0x9e421a, 0, 2.09, 0.14, 1.08, 0.27, 0.83)
    ball(o, 0xffe886, 0, 1.97, 0.78, 0.22, 0.18, 0.17, 0.011)
    return
  }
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
export function house(p, type, mill, broadcast = false) {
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
    if (broadcast) {
      speakers(p)
      return
    }
    const pipe = group(p, type ? -1.61 : 1.54, 4.77, -0.65)
    pipe.rotation.z = type ? 0.21 : -0.16
    cyl(pipe, oak, 0, 0.46, 0, 0.29, 0.38, 1.65, 12, 0.022)
    for (let h of [0.55, 1.06]) cyl(pipe, 0x534041, 0, h, 0, 0.36, 0.37, 0.13, 12, 0.012)
    cyl(pipe, 0xc17a43, 0, 1.31, 0, 0.425, 0.41, 0.18, 12, 0.024)
    cyl(pipe, dark, 0, 1.409, 0, 0.32, 0.32, 0.02)
  }
}

// Twin enamel horns share a brass stand, but flare out in different directions.
function speakers(p) {
  const stand = group(p, -0.18, 5.46, 0)
  cyl(stand, dark, 0, 0.48, 0, 0.12, 0.16, 1.24, 12, 0.015)
  for (const h of [0.22, 0.88]) cyl(stand, trim, 0, h, 0, 0.2, 0.21, 0.09, 12, 0.01)
  box(stand, oak, 0, 0.65, 0, 1.88, 0.14, 0.22, 0.018)
  for (const side of [-1, 1]) {
    const horn = group(stand, side * 0.65, 1.22, 0)
    horn.rotation.order = 'YXZ'
    horn.rotation.set(-0.25, 0.23 + side * 0.32, 0)
    const bell = group(horn)
    bell.rotation.x = PI / 2
    lathe(
      bell,
      (v, i) => [dark, 0x8b1915, 0xbf2415, 0xe53c20, 0xff5430, 0x8a1413, 0x4c1418, 0x310f18][i % 8],
      [
        [0, -0.54],
        [0.26, -0.51],
        [0.32, -0.1],
        [0.57, 0.43],
        [0.61, 0.54],
        [0.52, 0.57],
        [0.26, 0.04],
        [0, -0.24],
      ],
      0.014,
    )
    loop(horn, 0xe74325, 0, 0, 0.54, 0.572, 0.055, 0.014)
    cyl(horn, 0xb01c15, 0, 0, 0.22, 0.16, 0.09, 0.48, 20, 0.01).rotation.x = PI / 2
    ball(horn, 0xf45526, 0, 0, 0.47, 0.16, 0.16, 0.059)
    box(stand, trim, side * 0.65, 0.84, 0, 0.12, 0.41, 0.17, 0.012)
  }
}

function roof(p, x, y, z, radius, height, type, spots = false) {
  const o = group(p, x, y - (height * 3.65) / 1.94, z)
  o.scale.set(radius / 3.18, height / 1.94, radius / 3.18)
  cap(o, type, spots)
  return o
}
function garland(p, points, count) {
  tube(p, 0x42581c, points, 0.048, 0.009, 32)
  const path = new T.CatmullRomCurve3(points.map((pt) => new V(...pt)))
  for (let j = 0; j < count; j++) {
    const v = path.getPoint((j + 0.4) / count)
    const sprig = group(p, v.x, v.y, v.z)
    sprig.rotation.z = rand(-0.5, 0.5)
    for (const side of [-1, 1]) {
      ball(
        sprig,
        side === 1 ? 0x648f16 : 0x468319,
        side * 0.087,
        0,
        0.076,
        0.097,
        0.166,
        0.089,
        0.008,
      ).rotation.z = -side * 0.63
    }
    for (const side of [-1, 1]) {
      leaf(sprig, 0, 0, 0, side * 1.34, rand(0.21, 0.35), pick(greens))
    }
    if (j % 3 === 1) bloom(sprig, 0, 0, 0.155, 0.2, pick([petals[0], petals[1], petals[3]]))
  }
}
function insetWindow(p, x, y, z, angle, scale = 1) {
  const o = group(p, x, y, z)
  o.rotation.y = angle
  o.scale.setScalar(scale)
  arch(o, dark, 0.5, 0.63, 0, 0.012)
  arch(o, 0x351e18, 0.37, 0.6, 0.07)
  frame(o, oak, 0.44, 0.6, 0.105, 0.075)
  box(o, oak, 0, 0.46, 0.17, 0.069, 0.95, 0.066)
  box(o, oak, 0, 0.56, 0.17, 0.73, 0.064, 0.071)
  box(o, trim, 0, 0, 0.12, 1.19, 0.16, 0.39, 0.015)
  for (const s of [-1, 1]) box(o, dark, 0.37 * s, -0.13, 0.086, 0.17, 0.23, 0.22)
}

// A wide thatched cottage. The straw and trailing vines follow the bell-shaped eave.
export function cottage(p) {
  const floor = group(p)
  floor.scale.set(1.49, 0.8, 1)
  cyl(floor, cream, 0, 1.7, 0, 1.91, 2.14, 3.4, 52, 0.021)
  cyl(floor, dark, 0, 2.96, 0, 2.07, 2.08, 0.28, 48, 0.017)
  for (let j = 0; j < 32; j++) {
    const q = group(floor)
    q.rotation.y = (j * TAU) / 32
    box(q, pick([0xd09e5b, 0xdfb378, 0xb48650]), 0, 0.19, 2.13, 0.416, 0.38, 0.13, 0.013)
  }
  const entry = group(p, -1.12, 0, -0.08)
  entry.rotation.y = -0.13
  entry.scale.setScalar(0.92)
  door(entry, 1)
  insetWindow(p, 0.66, 0.48, 2.01, 0.12, 0.92)
  insetWindow(p, 2.21, 0.48, 1.39, 0.59, 0.9)
  const top = roof(p, 0, 2.56, 0, 2.79, 2.22, 3)
  top.scale.x *= 1.44
  top.rotation.z = -0.053
  const turret = group(p, 0.41, 0.33, -0.18)
  cyl(turret, cream, 0, 4.97, 0, 1.01, 1.12, 1.65, 32, 0.018)
  cyl(turret, oak, 0, 5.49, 0, 1.13, 1.15, 0.17, 32, 0.015)
  roof(turret, 0, 5.75, 0, 1.62, 1.18, 3)
  const attic = group(turret, 0.28, 4.74, 1.32)
  attic.rotation.y = 0.14
  box(attic, oak, 0, 0.58, -0.29, 1.05, 1.18, 0.66, 0.011)
  arch(attic, dark, 0.56, 0.74, 0.035)
  frame(attic, 0xabb113, 0.58, 0.76, 0.09, 0.132)
  insetWindow(attic, 0, 0, 0.13, 0, 1.08)
  for (const side of [-1, 1]) leaf(attic, side * 0.09, 0.07, 0.39, side, 0.22, 0x5b891d)
  for (const a of [0.22, 0.68]) {
    const dormer = group(p, 3.9 * sin(a), 2.31, 2.72 * cos(a))
    dormer.rotation.y = a * 0.78
    dormer.scale.set(1, 0.68, 1)
    box(dormer, dark, 0, 0.41, -0.36, 1.01, 0.84, 0.81)
    arch(dormer, oak, 0.58, 0.4, 0.03)
    frame(dormer, 0xb6b71a, 0.58, 0.43, 0.05, 0.133)
    windowBox(dormer, 0, 0.073, false)
  }
  // Uneven sheaves wrapping around the base of the attic.
  for (let j = 0; j < 86; j++) {
    const a = (TAU * j) / 86
    const pts = []
    const end = rand(0.63, 0.79)
    for (let k = 0; k < 6; k++) {
      const t = end + ((1.34 - end) * k) / 5
      pts.push(roofPoint(3, a, t, 0.12))
    }
    tube(top, pick([0xffbf24, 0xdc830e, 0xe59407, 0xf6aa14]), pts, 0.105, 0, 8)
  }
  garland(
    p,
    [
      [-2.42, 4.13, 1.71],
      [-1.61, 4.41, 1.63],
      [-0.53, 4.26, 2.01],
      [0.6, 4.01, 2.25],
      [1.76, 4.27, 1.7],
      [2.48, 4.05, 1.51],
    ],
    15,
  )
  garland(
    p,
    [
      [-3.72, 3.21, 0.99],
      [-2.25, 4.09, 1.78],
      [-1.28, 3.85, 2.26],
      [-0.43, 3.34, 2.66],
      [0.38, 3.89, 2.18],
      [1.42, 4.27, 1.67],
      [2.55, 3.46, 1.91],
      [3.51, 3.15, 1.06],
    ],
    26,
  )
  garland(
    p,
    [
      [-0.43, 3.35, 2.66],
      [-0.21, 2.86, 2.98],
      [-0.34, 2.22, 2.93],
    ],
    6,
  )
  garland(
    p,
    [
      [3.42, 3.3, 1.09],
      [3.71, 2.7, 1.18],
      [3.65, 2, 1.04],
    ],
    6,
  )
}

// Offset two rounded volumes, with a timber balcony around the upper room.
export function tower(p) {
  const wing = group(p, 1.54, 0, -0.78)
  cyl(wing, cream, 0, 1.76, 0, 1.05, 1.35, 3.52, 38, 0.02)
  roof(wing, 0, 3.69, 0, 1.6, 1.11, 0, true)
  insetWindow(wing, 1.03, 1.31, 0.56, 1.07, 0.94)
  lathe(
    p,
    (v) => (v.y < 0.36 ? 0xb09575 : cream),
    [
      [1.9, 0],
      [1.9, 0.28],
      [1.83, 0.41],
      [1.49, 3.52],
      [1.43, 3.79],
      [1.18, 4.03],
      [1.15, 5.97],
      [0, 6],
    ],
    0.019,
  )
  for (let j = 0; j < 29; j++) {
    const brick = group(p)
    brick.rotation.y = rand(0.85, TAU - 0.85)
    const y = rand(0.58, 3.61)
    box(
      brick,
      pick([0xe9cc9c, 0xd9b38d, 0xb69a85]),
      0,
      y,
      1.88 - 0.107 * y,
      0.47,
      0.2,
      0.065,
      0.007,
    )
  }
  for (const [y, radius] of [
    [3.94, 2.04],
    [4.11, 1.98],
    [5.93, 1.28],
  ])
    cyl(p, y === 4.11 ? oak : dark, 0, y, 0, radius, radius - 0.075, 0.19, 48, 0.016)
  roof(p, 0, 6.19, 0, 2.06, 1.74, 0, true)
  const entry = group(p, 0, 0.03, -0.33)
  door(entry, 0, true)
  for (const a of [-1.02, 1.15, 2.64]) {
    insetWindow(p, 1.56 * sin(a), 1.43, 1.56 * cos(a), a, 1.04)
  }
  for (const a of [0, 1.79, -1.87]) insetWindow(p, 1.11 * sin(a), 4.41, 1.11 * cos(a), a, 1.14)
  for (let j = 0; j < 9; j++) {
    const a = 0.35 + 0.153 * j
    tuft(p, 1.81 * sin(a), 4.2, 1.81 * cos(a), 0.42, true)
  }
  garland(
    p,
    [
      [1.01, 4.25, 1.61],
      [1.35, 3.96, 1.68],
      [1.2, 3.53, 1.64],
      [1.36, 2.88, 1.22],
    ],
    9,
  )
}

// Timbered upper floor, plaster infill, flower ledges and a curved side roof.
export function lodge(p) {
  box(p, cream, 0, 2.32, 0, 3.82, 4.64, 3.6, 0.027)
  for (let j = 0; j < 4; j++) {
    const wall = group(p)
    wall.rotation.y = (j * PI) / 2
    const w = j % 2 ? 1.8 : 1.91,
      z = j % 2 ? 1.91 : 1.8
    for (const y of [0.22, 2.54, 4.61]) box(wall, dark, 0, y, z, 2 * w + 0.25, 0.19, 0.21, 0.013)
    box(wall, oak, w, 2.36, z, 0.22, 4.71, 0.22, 0.015)
    if (j % 2) {
      // Keep both diagonals of each bay visible below the overhanging roof.
      box(wall, oak, 0, 3.57, z, 0.19, 2.08, 0.2, 0.012)
      for (const start of [-w, 0])
        for (const s of [-1, 1])
          rod(
            wall,
            oak,
            [start, 3.57 + s * 0.91, z + 0.07],
            [start + w, 3.57 - s * 0.91, z + 0.07],
            0.106,
            0.106,
            6,
            0.014,
          )
    } else insetWindow(wall, 0, 3.08, z + 0.04, 0, 1.12)
  }
  roof(p, 0, 4.95, 0, 3.17, 1.89, 0)
  const porch = group(p, -0.48, 0, -0.18)
  door(porch, 0)
  const wing = group(p, 2.11, 0, 0.28)
  box(wing, cream, 0, 0.94, 0, 1.78, 1.87, 3.18, 0.02)
  insetWindow(wing, 0.91, 0.47, 0.37, PI / 2, 0.97)
  const sheet = new ParametricGeometry(
    (u, v, t) => {
      t.set(
        1.73 - 2.32 * u,
        1.72 + 0.86 * (1 - cos(PI * u)) * 0.5 + 0.09 * cos(v * TAU),
        3.86 * (v - 0.5),
      )
    },
    18,
    12,
  )
  shape(wing, sheet, (v) => (v.y < 1.96 ? 0xdb460f : 0xff7910), 0, 0, 0, 1, 1, 1, 0.028)
  box(wing, 0xd2460f, 1.68, 1.68, 0, 0.2, 0.22, 3.89, 0.021)
  box(wing, oak, 0.82, 0.95, 1.56, 0.17, 1.91, 0.17, 0.012)
  box(wing, oak, 0.04, 1.81, 1.54, 1.68, 0.18, 0.2, 0.012)
  box(p, oak, 0.18, 2.79, 1.92, 3.87, 0.28, 0.41, 0.02)
  for (let i = 0; i < 17; i++) tuft(p, -1.41 + i * 0.21, 2.87, 2.07, 0.46, true)
  garland(
    p,
    [
      [1.93, 4.47, 1.95],
      [1.68, 3.95, 2.04],
      [1.91, 3.39, 2.01],
      [1.49, 2.86, 2.17],
      [1.68, 2.18, 2.19],
      [1.29, 1.51, 2.11],
    ],
    15,
  )
}

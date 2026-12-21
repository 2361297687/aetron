import * as T from 'three'
import { PI, sin, cos, group, box, rod, cyl, ball, shape, loop, lathe, tube } from '../art.js'
import { bloom, leaf, greens, petals } from './garden.js'

const dark = 0x542e20,
  oak = 0x90502b,
  honey = 0xbc7137,
  trim = 0xffba3c,
  cream = 0xffe6bb
const plaster = [0xffe7b9, 0xffecc9, 0xffdbab, 0xffefcc]
const stone = [0xddb78d, 0xe7c99d, 0xc99d78, 0xe9c096]
const roofs = [
  [0x983112, 0xd84812, 0xf56913, 0xff8116, 0xff9122],
  [0xad530b, 0xe4890c, 0xffa914, 0xffc225, 0xffd641],
  [0x831f14, 0xc43113, 0xe34216, 0xf4561b, 0xff6925],
  [0x555c18, 0x849218, 0xa3b720, 0xbac62a, 0xd4d940],
]
const sides = [-1, 1]

// All roofs use the same rounded shingle. The raised nose catches a fine
// highlight and the dark lower edge separates overlapping courses.
function tileGeometry() {
  const tile = new T.BufferGeometry()
  const ring = [
    [0, -0.49],
    [0.84, -0.49],
    [0.96, -0.39],
    [1, -0.21],
    [1, 0.21],
    [0.96, 0.39],
    [0.84, 0.49],
    [0, 0.49],
  ]
  const verts = [],
    indices = []
  for (const [y, k] of [
    [0, 1],
    [0.64, 1],
    [1, 0.92],
  ]) {
    for (const [x, z] of ring) verts.push(x * k, y, z * k)
  }
  for (let j = 0; j < 16; j++) {
    const next = j % 8 === 7 ? j - 7 : j + 1
    indices.push(j, j + 8, next, next, j + 8, next + 8)
  }
  for (let j = 1; j < 7; j++) indices.push(16, 17 + j, 16 + j)
  tile.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  tile.setIndex(indices)
  tile.computeVertexNormals()
  return tile
}
const tile = tileGeometry()
const triangle = new T.BufferGeometry()
triangle.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3))
triangle.setIndex([0, 1, 2])
triangle.computeVertexNormals()

// Local +Z is the gable end. Rotate the complete frame for a long eave.
function roof(p, half, depth, rise, type, small = false) {
  const cl = roofs[type]
  const slope = Math.atan2(rise, half),
    len = Math.hypot(rise, half)
  const cols = Math.max(3, Math.round((2 * depth) / (small ? 0.34 : 0.48)))
  const rows = Math.max(3, Math.round(len / (small ? 0.26 : 0.39)))
  const h = len / rows,
    w = (2 * depth) / cols
  for (const s of sides) {
    const side = group(p, 0, rise, 0)
    side.rotation.y = s < 0 ? PI : 0
    side.rotation.z = -slope
    box(side, dark, len / 2, -0.122, 0, len + 0.07, 0.22, depth * 2 + 0.045, 0.018)
    box(side, cl[0], len / 2, -0.018, 0, len + 0.08, 0.102, depth * 2, 0.012)
    for (let row = 0; row < rows; row++) {
      const shift = (row % 2) * 0.5
      for (let j = 0; j < cols + shift; j++) {
        const a = Math.max(0, j - shift),
          b = Math.min(cols, j + 1 - shift)
        const tint =
          cl[2 + Math.floor(1.45 + 0.83 * sin(row * 7 + j * 3.2) + 0.55 * cos(j * 2.17 + row))]
        const shingle = shape(
          side,
          tile,
          (v) => (v.y < 0.2 ? cl[0] : v.y < 0.8 ? cl[1] : tint),
          row * h,
          0.045,
          -depth + (a + b) * 0.5 * w,
          h * 1.13,
          small ? 0.074 : 0.105,
          (b - a) * w,
        )
        shingle.rotation.z = small ? -0.099 : -0.105
      }
    }
    box(side, oak, len - 0.02, -0.15, 0, 0.15, 0.19, depth * 2 + 0.12, 0.014)
    for (const end of sides) {
      const edge = group(side, 0, 0, end * (depth + 0.04))
      box(edge, oak, len * 0.5, -0.03, 0, len + 0.2, 0.29, 0.14, 0.018)
      box(edge, honey, len * 0.5, 0.093, 0, len + 0.22, 0.074, 0.165, 0.009)
      box(edge, 0xffcd75, len * 0.5, 0.003, end * 0.075, len + 0.16, 0.04, 0.016)
    }
  }
  const radius = small ? 0.106 : 0.16
  for (let i = 0; i < cols; i++)
    cyl(
      p,
      cl[i % 3 ? 3 : 4],
      0,
      rise + 0.062,
      (i + 0.5) * w - depth,
      radius * 0.9,
      radius,
      w + 0.04,
      10,
      0.01,
    ).rotation.x = PI / 2
  for (const s of sides)
    ball(p, trim, 0, rise + 0.05, s * (depth + 0.09), radius * 0.85, radius * 0.85, 0.07, 0.01)
}

function beam(p, x, y, u, v, z, w = 0.126, color = oak) {
  box(
    p,
    color,
    (x + u) / 2,
    (y + v) / 2,
    z,
    Math.hypot(u - x, v - y) + 0.03,
    w,
    0.115,
    0.01,
  ).rotation.z = Math.atan2(v - y, u - x)
}

function gable(p, w, h, color) {
  shape(p, triangle, color, 0, 0, 0, w, h, 1)
  box(p, oak, 0, 0, 0.06, w * 2 + 0.1, 0.17, 0.14, 0.012)
  for (const s of sides) {
    beam(p, 0, h, s * w, 0, 0.04, 0.19)
    beam(p, s * w * 0.46, 0, s * w * 0.46, h * 0.53, 0.06, 0.115)
    beam(p, s * w * 0.47, 0.04, s * w * 0.72, h * 0.26, 0.05, 0.085)
  }
  box(p, oak, 0, h * 0.5, 0.05, 0.138, h, 0.14, 0.01)
}
function roundWindow(p, r, clock = false) {
  const disk = (c, z, k) => (cyl(p, c, 0, 0, z, k * r, k * r, 0.12, 24, 0.012).rotation.x = PI / 2)
  disk(dark, 0, 1.13)
  disk(clock ? 0xffedb7 : 0x264c62, 0.082, 0.91)
  loop(p, trim, 0, 0, 0.14, r * 0.9, 0.054, 0.01)
  if (clock) {
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      ball(p, oak, sin(a) * r * 0.68, cos(a) * r * 0.68, 0.157, 0.032)
    }
    beam(p, 0, 0, r * 0.41, r * 0.24, 0.17, 0.048, dark)
    beam(p, 0, 0, -r * 0.32, r * 0.56, 0.17, 0.048, dark)
  } else {
    box(p, honey, 0, 0, 0.16, 0.074, r * 1.78, 0.056)
    box(p, honey, 0, 0, 0.16, r * 1.8, 0.075, 0.056)
    ball(p, 0xfff4b3, -r * 0.34, r * 0.43, 0.15, r * 0.16, r * 0.12, 0.025)
  }
}

function planter(p, width) {
  box(p, dark, 0, 0, 0.19, width, 0.28, 0.4, 0.02)
  box(p, honey, 0, 0.02, 0.4, width + 0.06, 0.21, 0.05, 0.007)
  box(p, oak, 0, 0.12, 0.42, width + 0.11, 0.074, 0.1)
  for (let j = 0; j < 7; j++) {
    const x = (width * (j - 3)) / 7
    ball(p, greens[j % 5], x, 0.18 + (j % 2) * 0.055, 0.26, 0.19, 0.16, 0.18)
    leaf(p, x, 0.12, 0.42, j, 0.23, greens[(j + 2) % 5])
    bloom(p, x, 0.26 + 0.055 * cos(3 * j), 0.39, 0.106 + 0.017 * sin(j), petals[(j * 3) % 5])
  }
}

function windowFrame(p, flowers = true, shutters = true) {
  box(p, dark, 0, 0, 0, 1.04, 1.4, 0.12, 0.015)
  for (const dx of sides) {
    for (const dy of sides) {
      const pane = group(p, dx * 0.211, dy * 0.277, 0.08)
      box(pane, dy > 0 ? 0x34708b : 0x255066, 0, 0, 0, 0.35, 0.473, 0.048)
      box(pane, dy > 0 ? 0x8dd4dc : 0x5998ac, 0, -0.18, 0.026, 0.336, 0.068, 0.012)
      box(pane, 0xdbf5e6, -0.056, 0.083, 0.03, 0.035, 0.23, 0.01).rotation.z = -0.61
    }
    if (!shutters) continue
    const shutter = group(p, dx * 0.694, 0, 0.095)
    shutter.rotation.y = -dx * 0.17
    box(shutter, oak, 0, 0, 0, 0.295, 1.24, 0.098, 0.012)
    for (let i = 0; i < 6; i++)
      box(shutter, honey, 0, 0.46 - 0.18 * i, 0.053, 0.26, 0.1, 0.051).rotation.x = -0.19
    for (const s of sides) box(shutter, dark, 0, 0.49 * s, 0.09, 0.31, 0.058, 0.07)
  }
  box(p, honey, 0, 0, 0.098, 0.057, 1.18, 0.06)
  box(p, honey, 0, 0, 0.098, 0.91, 0.058, 0.06)
  box(p, oak, 0, 0.689, 0.052, 1.2, 0.14, 0.25, 0.014)
  box(p, cream, 0, -0.69, 0.086, 1.24, 0.14, 0.3, 0.013)
  if (flowers) planter(group(p, 0, -0.73, 0.08), 1.12)
}

function door(p, type) {
  for (const [z, r, color] of [
    [0, 0.87, dark],
    [0.065, 0.79, honey],
    [0.125, 0.69, dark],
  ]) {
    box(p, color, 0, 0.93, z, 2 * r, 1.78, 0.15, 0.014)
    cyl(p, color, 0, 1.79, z, r, r, 0.15, 28, 0.012).rotation.x = PI / 2
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.182,
      h = 1.62 + Math.sqrt(0.64 ** 2 - x * x)
    box(p, i % 2 ? 0x884123 : 0x9c5027, x, 0.13 + h / 2, 0.211, 0.166, h, 0.083, 0.006)
  }
  roundWindow(group(p, 0, 1.78, 0.263), 0.315)
  for (const y of [0.42, 1.24]) {
    box(p, dark, -0.46, y, 0.265, 0.42, 0.092, 0.05)
    for (const x of [-0.57, -0.36]) ball(p, trim, x, y, 0.3, 0.031)
  }
  ball(p, trim, 0.398, 1.016, 0.329, 0.093, 0.093, 0.09, 0.012)
  box(p, 0xb88b69, 0, 0.061, 0.335, 2.13, 0.122, 0.75, 0.016)
  box(p, 0xf2cea3, 0, 0.137, 0.275, 1.88, 0.115, 0.56, 0.014)
  for (const dx of sides) {
    box(p, stone[0], dx * 0.8, 0.29, 0.09, 0.264, 0.43, 0.31, 0.013)
    beam(p, dx * 0.9, 2.39, dx * 1.21, 2.79, 0.22, 0.12)
  }
  const awning = group(p, 0, 2.53, 0.52)
  awning.scale.set(1, 0.83, 1)
  roof(awning, 1.14, 0.58, 0.65, type, true)
  shape(awning, triangle, oak, 0, 0, 0.48, 1.12, 0.65, 1)
  const lamp = group(p, -1.039, 1.91, 0.29)
  box(lamp, dark, 0, 0.26, -0.086, 0.1, 0.13, 0.52, 0.014)
  cyl(lamp, 0xffda64, 0, 0, 0, 0.149, 0.13, 0.347, 8, 0.01)
  for (const s of sides) {
    cyl(lamp, dark, 0, 0.202 * s, 0, 0.12, 0.209, 0.113, 8, 0.012)
    box(lamp, oak, 0.122 * s, 0, 0.066, 0.028, 0.34, 0.038)
  }
}

function vine(p, width) {
  const pts = []
  for (let i = 0; i <= 20; i++) {
    const x = (i / 10 - 1) * width,
      y = 0.1 - 0.39 * Math.abs(sin((i * PI) / 10))
    pts.push([x, y, 0.05])
    leaf(p, x, y, 0.06, i * 1.37, 0.33, greens[i % 5])
    if (i % 3 === 1) bloom(p, x, y, 0.149, 0.148, i % 2 ? 0xff7bab : 0xb579ff)
  }
  tube(p, 0x4b771a, pts, 0.034)
}

function chimney(p, height) {
  box(p, 0xb26038, 0, -height * 0.5, 0, 0.578, height, 0.59, 0.018)
  for (let i = 1; i < height / 0.27; i++) {
    box(
      p,
      i % 2 ? 0xe59a5a : 0xbb7547,
      ((i % 2) - 0.5) * 0.176,
      -i * 0.27,
      0.302,
      0.303,
      0.138,
      0.048,
    )
    box(p, 0xf1be86, 0, -i * 0.27 - 0.11, 0, 0.59, 0.033, 0.607)
  }
  box(p, dark, 0, -0.1, 0, 0.73, 0.2, 0.746, 0.02)
  box(p, 0xe3aa6a, 0, 0.037, 0, 0.81, 0.124, 0.803, 0.015)
  box(p, 0x47251c, 0, 0.106, 0, 0.491, 0.026, 0.482)
}
// Twin enamel horns share a brass stand, but flare out in different directions.
function speakers(p, height) {
  const stand = group(p, 0, height, 0)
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

function dormer(p, type) {
  box(p, cream, 0, 0.44, -0.53, 1.1, 0.91, 1.08)
  gable(group(p, 0, 0.89, 0), 0.56, 0.55, cream)
  roof(group(p, 0, 0.88, -0.55), 0.76, 0.74, 0.67, type, true)
  const pane = group(p, 0, 0.58, 0.132)
  pane.scale.setScalar(0.58)
  windowFrame(pane, false, false)
}

// Width/depth are measured to the outer face of the half-timber walls.
// The same dimensions drive roof pitch, navigation and the minimap.
export function plan(kind, type) {
  const wide = kind === 'cottage' || kind === 'lodge'
  const across = wide || (kind === 'house' && type === 1)
  const width = wide ? 2.85 : kind === 'tower' ? 1.69 : 1.96
  const depth = wide ? 1.66 : 1.75
  const height = { tower: 5.88, lodge: 5.08, mill: 4.9, broadcast: 3.35 }[kind] ?? 3.09
  const rise = kind === 'tower' ? 1.93 : across ? 1.86 : 2.19
  const entry = wide ? -1.16 : 0
  return { width, depth, height, rise, entry, across }
}

export function house(p, kind, type) {
  const { width: w, depth: d, height: h, rise, entry, across } = plan(kind, type)
  const wall = plaster[type]
  const tall = h > 4
  const mill = kind === 'mill'
  const ivy = kind === 'cottage' || kind === 'lodge' || kind === 'tower'
  box(p, wall, 0, h / 2, 0, 2 * w, h, 2 * d, 0.022)
  for (let i = 0; i < 4; i++) {
    const front = i === 0,
      back = i === 2
    const half = i % 2 === 0 ? w : d
    const frame = group(p)
    frame.rotation.y = i * PI * 0.5
    const side = group(frame, 0, 0, i % 2 ? w : d)
    const count = Math.ceil(half * 2.5)
    for (let j = 0; j < count; j++) {
      const length = (2 * half) / count
      box(
        side,
        stone[(i + j) % 4],
        -half + (j + 0.5) * length,
        0.204,
        0.02,
        length - 0.016,
        0.4,
        0.19,
        0.012,
      )
    }
    for (const dir of sides) {
      for (let j = 0; j < 3; j++) {
        const x = dir * (half - 0.33 - (j % 2) * 0.18),
          y = 0.51 + 0.209 * j
        box(side, stone[(i + j) % 4], x, y, 0.008, 0.41, 0.157, 0.044)
      }
      box(side, oak, dir * (half - 0.036), h / 2, 0.023, 0.17, h, 0.166, 0.015)
      beam(side, dir * (half - 0.13), h - 0.71, dir * (half - 0.64), h - 0.16, 0.079, 0.13)
    }
    box(side, dark, 0, h - 0.12, 0.024, half * 2, 0.177, 0.22, 0.016)
    box(side, honey, 0, h - 0.198, 0.094, half * 2, 0.061, 0.114)
    if ((i % 2 === 1) === across) {
      gable(group(side, 0, h, 0.008), half, rise, wall)
      if (!mill || !front)
        roundWindow(
          group(side, 0, h + 0.74, 0.13),
          kind === 'broadcast' ? 0.549 : 0.405,
          kind === 'broadcast',
        )
    }
    if (front) {
      door(group(side, entry, 0, 0), type)
      if (w > 2) {
        windowFrame(group(side, 1.22, 1.65, 0.064))
        if (!tall) {
          vine(group(side, 1.33, h - 0.21, 0.55), 1.31)
          // Climbing wisteria on the sunlit eaves.
          for (const start of [0.18, 2.53]) {
            const base = group(side, start, h - 0.12, 0.53)
            tube(
              base,
              0x546f20,
              [
                [0, -1.52, -0.34],
                [0.11, -0.88, -0.32],
                [-0.07, -0.53, -0.22],
                [0, 0, 0],
                [0.24, 0.43, -0.32],
              ],
              0.044,
            )
            for (let j = 0; j < 14; j++) {
              const t = j / 13,
                y = 0.31 - 1.68 * t
              const a = 2.4 * j
              const z = -Math.max(0, Math.min(0.32, -y * 0.41))
              const x = 0.121 * sin(a)
              leaf(base, x, y, z, a, 0.308, greens[j % 5])
              ball(base, greens[(j + 2) % 5], x, y, z, 0.109, 0.089, 0.084)
              if (j % 4 === 2) {
                for (let k = 0; k < 4; k++)
                  ball(
                    base,
                    [0x8950bd, 0xb47fe9, 0xd698f8, 0xebc3fb][k],
                    x + 0.05 * cos(k * 3),
                    y - k * 0.078,
                    z + 0.1,
                    0.105 - 0.015 * k,
                  )
              }
            }
          }
        }
      } else {
        const pane = group(side, 1.28, 1.46, 0.067)
        pane.scale.setScalar(0.655)
        windowFrame(pane, true, false)
      }
    } else {
      for (const x of half > 2 ? [-1.25, 1.25] : [0])
        windowFrame(group(side, x, 1.63, 0.071), !back)
      if (ivy && !tall) vine(group(side, 0, h - 0.28, 0.17), half)
    }
    if (tall) {
      box(side, dark, 0, 2.98, 0.061, half * 2 + 0.1, 0.175, 0.232, 0.02)
      for (const x of [-0.51, 0.51]) {
        const bay = group(side, half * x, 1.49 + h / 2, 0.083)
        if (half > 2 || (!front && x > 0)) {
          beam(bay, -half * 0.4, -0.84, half * 0.4, 0.87, 0)
          beam(bay, -half * 0.4, 0.87, half * 0.4, -0.84, 0)
        } else if (!mill || !front) {
          bay.scale.setScalar(0.78)
          windowFrame(bay, true, false)
        }
      }
      box(side, oak, 0, h / 2 + 1.48, 0.064, 0.14, h - 3, 0.18, 0.012)
      if (ivy) vine(group(side, 0, 2.94, 0.22), half)
    }
  }
  const frame = group(p, 0, h, 0)
  if (across) frame.rotation.y = PI / 2
  const half = across ? d : w,
    depth = across ? w : d
  // Project the rakes beyond the gable without leaving gaps under the eaves.
  const extra = 0.36
  const top = group(frame, 0, (-extra * rise) / half + 0.128, 0)
  roof(top, half + extra, depth + 0.34, rise * (1 + extra / half), type)
  if (across) {
    for (const x of w > 2 ? [-1.22, 1.19] : [0]) dormer(group(p, x, h + 0.214, d - 0.19), type)
  } else if (!mill) {
    for (const s of sides) {
      const g = group(p, s * (w - 0.19), h + 0.214, 0)
      g.rotation.y = (s * PI) / 2
      dormer(g, type)
    }
  }
  if (kind === 'broadcast') speakers(p, h + rise + 0.14)
  else if (!mill && kind !== 'tower') {
    const stack = group(p, across ? w - 0.73 : -1.01, h + rise + 0.49, across ? -0.69 : -0.79)
    chimney(stack, 1.84)
  }
  if (kind === 'tower') {
    const balcony = group(p, 0, 3.06, d + 0.4)
    box(balcony, oak, 0, 0, 0, w * 2 + 0.18, 0.19, 0.92, 0.019)
    for (let i = -4; i <= 4; i++) box(balcony, dark, i * 0.4, 0.444, 0.4, 0.092, 0.79, 0.092, 0.009)
    box(balcony, honey, 0, 0.845, 0.4, 2 * w + 0.13, 0.106, 0.147, 0.01)
    for (const s of sides) planter(group(balcony, s * 0.97, 0.72, 0.34), 1.17)
  }
  if (mill) {
    rod(p, dark, [0, 4.23, d], [0, 4.23, d + 1.35], 0.195)
    for (const s of sides)
      beam(group(p, 0, 0, d + 0.15), s * (w - 0.07), 3.04, 0, 4.7, 0.035, 0.153)
  }
}

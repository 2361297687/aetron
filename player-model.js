// Character proportions are in sculpt units (the whole figure is about 100 high).
// +Y points up, +Z points out of the face. All the body sections have closed backs.
import * as T from 'three'
import { PI, TAU, sin, cos, group, shape, bake, tube } from './art.js'

const skin = 0xffdfc6,
  peach = 0xf6af8d,
  white = 0xfffefb,
  pearl = 0xebeef8,
  piping = 0xb9bed1,
  seam = 0x8b91a4
const round = new T.SphereGeometry(1, 14, 10)

function oval(p, c, x, y, z, rx, ry, rz, ink = 0) {
  return shape(p, round, c, x, y, z, rx, ry, rz, ink)
}

// Weld normals across the UV seam. Keeping the UV vertices separate lets the
// face wrap around both cheeks without projecting the eyes onto the back.
function surface(sides, rows, at) {
  const pos = [],
    idx = []
  const pitch = sides + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= sides; i++) {
      pos.push(...at((i / sides - 0.5) * TAU, j / rows))
      if (i === sides || j === rows) continue
      const k = j * pitch + i
      idx.push(k, k + 1, k + pitch, k + 1, k + pitch + 1, k + pitch)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const normals = geo.attributes.normal,
    n = new T.Vector3(),
    other = n.clone()
  for (let i = 0; i <= rows * pitch; i += pitch) {
    n.fromBufferAttribute(normals, i)
      .add(other.fromBufferAttribute(normals, i + sides))
      .normalize()
    for (const j of [i, i + sides]) normals.setXYZ(j, n.x, n.y, n.z)
  }
  return geo
}
const saturate = (u) => Math.max(0, Math.min(1, u))
const smooth = (u) => {
  u = saturate(u)
  return u * u * (3 - 2 * u)
}
const signedPower = (x, n) => Math.sign(x) * Math.abs(x) ** n

// Cross sections: height, half width, half depth, optional forward offset.
// A separate depth profile shapes the heel, instep, calves, belly and nape.
function section(p, c, sections, ink = 0.55, exponent = 1, modify = null, sides = 28) {
  const g = surface(sides, sections.length - 1, (a, t) => {
    const [y, w, d, z = 0] = sections[Math.round(t * (sections.length - 1))]
    const point = [w * signedPower(sin(a), exponent), y, z + d * signedPower(cos(a), exponent)]
    return modify ? modify(point, a, t) : point
  })
  return shape(p, g, c, 0, 0, 0, 1, 1, 1, ink)
}

const skull = [
  [-25, 0.01, 0.01, 6],
  [-24, 7, 10, 6],
  [-22, 13.6, 15.6, 5],
  [-19, 19.5, 19.4, 3.15],
  [-15, 23.5, 21.7, 1.6],
  [-11, 25, 23.2, 0.7],
  [-5, 25.25, 24.15, -0.06],
  [2, 25, 24.6, -0.45],
  [9, 24.2, 23.8, -1],
  [15, 21.6, 21.2, -1.35],
  [20, 17.25, 16.8, -1.55],
  [23, 11, 10.9, -1.6],
  [24.6, 5.1, 5.3, -1.6],
  [25, 0.01, 0.01, -1.6],
]
function skullPoint(theta, y) {
  let i = 1
  while (i < skull.length - 1 && skull[i][0] < y) i++
  const a = skull[i - 1],
    b = skull[i],
    t = (y - a[0]) / (b[0] - a[0])
  function interp(k) {
    const prev = skull[Math.max(0, i - 2)],
      next = skull[Math.min(i + 1, skull.length - 1)]
    const m = (b[k] - prev[k]) / (b[0] - prev[0]),
      n = (next[k] - a[k]) / (next[0] - a[0])
    return T.MathUtils.lerp(a[k], b[k], smooth(t)) + t * (1 - t) * (b[0] - a[0]) * (m * (1 - t) - n * t)
  }
  const x = interp(1) * sin(theta)
  const z = interp(3) + interp(2) * signedPower(cos(theta), 0.86)
  return [x, y, z]
}

function headSurface(p) {
  const sides = 86,
    rows = 58
  const g = surface(sides, rows, (a, t) => {
    const [x, y, z] = skullPoint(a, 50 * t - 25)
    // A soft bridge and tip, recessed sockets and a slight lower lip in profile.
    function bulge(cx, cy, w, h) {
      return Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / h) ** 2))
    }
    const relief =
      1.06 * bulge(0, -11, 2.15, 1.82) +
      0.57 * bulge(0, -8, 1.8, 3.8) -
      0.54 * bulge(10, -6.6, 5.2, 3.4) +
      0.51 * bulge(0, -17, 4.1, 1.3)
    return [x, y, z + Math.max(0, cos(a)) * relief]
  })
  // Parameterize the artwork by longitude, not a flat screen-space plane.
  const uv = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= sides; i++) uv.push(0.5 + ((i / sides - 0.5) * TAU) / 2.5, j / rows)
  shape(p, g, 0xffffff, 0, 0, 0, 1, 1, 1, 0.73)
  return new T.Float32BufferAttribute(uv, 2)
}

// Painted directly on the head, including upper-lid shadows and iris glints.
// The two expressions share a mesh; blinking only swaps the paint.
function portrait(closed) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.translate(256, 256)
  c.scale(512 / 62.5, 512 / 50)
  function path(color, d) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function ellipse(color, x, y, w, h) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, TAU)
    c.fillStyle = color
    c.fill()
  }
  function gradient(y1, y2, ...colors) {
    const g = c.createLinearGradient(0, y1, 0, y2)
    colors.forEach((col, j) => g.addColorStop(j / (colors.length - 1), col))
    return g
  }
  c.fillStyle = gradient(-12, 25, '#f0b397', '#ffe2cc', '#ffe6d1', '#ffe0c7', '#ffcfb3')
  c.fillRect(-32, -26, 64, 52)
  path('#bd7165', 'M -11 11.2 L -8.25 11.2 Q -10.35 15 -9.34 19.4 Q -11.1 16 -11 11.2')
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1.047)
    const cheek = c.createRadialGradient(16, 14, 0, 16, 14, 5)
    cheek.addColorStop(0, '#ff97794a')
    cheek.addColorStop(1, '#ff966600')
    ellipse(cheek, 16, 14, 5.4, 2.42)
    path(
      '#351f1b',
      'M 4.85 1.58 Q 4.08 .67 5.36 .19 Q 12.89 -2.93 19.2 -.6 Q 14.8 -.83 8.04 2.07 Q 6.17 2.72 4.85 1.58',
    )
    if (closed) {
      path('#352527', 'M 4.7 9.2 Q 11 11.8 18.8 7.8 Q 17.8 10.63 11.8 11.53 Q 6.4 11.79 4.7 9.2')
    } else {
      const eye = new Path2D(
        'M 4.92 7.22 Q 10 3.25 18.5 5.38 Q 18.7 13.91 12.37 14.42 Q 4.83 15 4.92 7.22',
      )
      c.save()
      c.clip(eye)
      c.fillStyle = gradient(5, 13, '#93857e', '#f2edf0', '#ffffff')
      c.fillRect(2, 2, 20, 16)
      ellipse('#301915', 11.48, 8.65, 5.18, 5.94)
      ellipse(gradient(5, 14, '#210e10', '#321412', '#71341f', '#bd6c46'), 11.48, 8.7, 4.63, 5.38)
      ellipse('#200e0e', 11.06, 8.87, 2.54, 3.68)
      ellipse('#fffefe', 11.42 - 2.55 * side, 7.75, 1.09, 1.13)
      ellipse('#f5cdad', 11.15 + 2.2 * side, 12.41, 0.44, 0.63)
      c.restore()
      path(
        '#251717',
        'M 4.25 8.09 Q 5.85 2.93 19.13 3.91 Q 19.59 8.04 17.6 10.9 L 17.78 6.05 Q 10 4.52 4.25 8.09',
      )
      path('#66382a', 'M 16.09 13.32 Q 17.48 12.57 18.27 10.81 Q 18.46 12.29 16.09 13.32')
    }
    c.restore()
  }
  path('#733e34', 'M -1.97 19 Q 0 17.85 1.88 19 Q 0 18.72 -1.97 19')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Each lock is a closed tapered volume curving from the crown towards
// the temples, fringe or nape. Angles are measured from the face centre.
function hair(p) {
  const cap = surface(80, 24, (a, t) => {
    const edge =
      1.18 + 0.78 * smooth((Math.abs(a) - 0.62) / 0.74) + 0.45 * smooth((Math.abs(a) - 1.53) / 0.84)
    const phi = edge * (1 - t)
    const r = 26.62
    return [r * sin(phi) * sin(a), r * cos(phi) + 0.93, r * sin(phi) * cos(a) - 1.23]
  })
  shape(p, cap, 0x12141b, 0, 0, 0, 1, 1, 1, 0.41)
  function lock(angle, end, sweep, width, depth, start = 0.05, bend = 0, flare = 0) {
    const sides = 24
    const g = surface(sides, 22, (a, t) => {
      const u = 1 - t,
        phi = start + u * (end - start)
      const swell = sin(PI * t) ** 0.81
      const azimuth =
        angle + sweep * (u ** 4 - 0.5) + bend * sin(PI * u) + width * sin(a) * Math.min(1, swell * 1.34)
      const r = 26.2 + depth * swell * (0.6 + 0.57 * cos(a)) + flare * u ** 4
      return [
        r * sin(phi) * sin(azimuth),
        1.61 + 1.082 * r * cos(phi),
        -1.46 + r * sin(phi) * cos(azimuth),
      ]
    })
    const tones = [0x06070b, 0x101118, 0x1b1d25, 0x262a35, 0x383e4a, 0x4c5260, 0x676d79]
    shape(
      p,
      g,
      (v, i) => {
        const a = TAU * ((i % (sides + 1)) / sides - 0.5)
        const q = (v.y + 11) / 43
        const sheen = Math.exp(-(((q - 0.65) / 0.2) ** 2))
        const val = cos(a) * 2.57 + q * 1.03 + 1.68 * sheen + 0.48 * sin(9 * a + angle * 33) + 0.03
        return tones[Math.min(6, Math.max(0, Math.round(val)))]
      },
      0,
      0,
      0,
      1,
      1,
      1,
      0.29,
    )
  }
  // Short lower layer under the ears and across the neck.
  for (let j = 0; j <= 10; j++) {
    const a = 1.39 + j * 0.35
    lock(
      a,
      2.13 + 0.44 * sin((j * PI) / 10) + 0.105 * cos(6.1 * a),
      0.28 * sin(3 * a),
      0.29,
      3.6,
      1.25,
      0.08,
      3.15,
    )
  }
  for (let j = 0; j < 10; j++) {
    const a = 1.21 + j * 0.432
    lock(
      a,
      1.81 + 0.32 * sin((j * PI) / 9) + 0.16 * cos(j * 4),
      0.48 * cos(2.2 * a),
      0.348,
      4.82,
      0.025,
      0.119 * sin(j),
      4.81,
    )
  }
  // Layered side-swept fringe with asymmetrical tips.
  for (const s of [-1, 1]) {
    lock(1.23 * s, 2.02, -0.16 * s, 0.224, 3.1, 0.94, 0.07 * s, 1.19)
    lock(1.64 * s, 1.91, 0.16 * s, 0.263, 4.82, 0.05, -0.12 * s, 4.06)
  }
  lock(-1.22, 1.415, -0.526, 0.37, 5.46, 0.03, 0.16, 7.34)
  lock(-1.016, 1.79, 0.254, 0.341, 5.12, 0.031, -0.08, 4.5)
  lock(-0.619, 1.689, 0.55, 0.374, 5.17, 0.04, -0.04, 4.48)
  lock(0.071, 1.707, 0.54, 0.436, 5.85, 0.03, -0.243, 5.11)
  lock(0.643, 1.705, 0.69, 0.38, 6.02, 0.021, -0.137, 5.82)
  lock(1.076, 1.637, 0.755, 0.311, 5.92, 0.031, -0.113, 7.28)
}

function makeHead(parent) {
  const base = group(),
    face = group()
  const uv = headSurface(face)
  const head = bake(face, parent, false)
  const eyes = [portrait(false), portrait(true)]
  const mesh = head.children[0]
  mesh.geometry.setAttribute('uv', uv)
  // Retain the village brush shader on the face, with a private texture.
  const paint = mesh.material
  mesh.material = paint.clone()
  mesh.material.onBeforeCompile = paint.onBeforeCompile
  mesh.material.map = eyes[0]
  hair(base)
  for (const s of [-1, 1]) {
    const ear = group(base, 25.57 * s, -9.66, 4.2)
    ear.rotation.y = s * 0.61
    oval(ear, skin, 0, 0, 0, 4.38, 5.85, 2.75, 0.72)
    oval(ear, peach, 0.27 * s, -0.33, 2, 2.74, 3.7, 0.89)
    tube(
      ear,
      0xc7754e,
      [
        [1.76 * s, 0.12, 2.64],
        [1.22 * s, 1.73, 2.61],
        [-0.16 * s, 1.74, 2.74],
        [-1.21 * s, 0.16, 2.86],
      ],
      0.43,
    )
    oval(ear, skin, -1.19 * s, -1.55, 2.63, 1.23, 1.58, 0.6)
  }
  bake(base, head, false)
  return {
    head,
    blink(closed) {
      mesh.material.map = eyes[closed ? 1 : 0]
    },
  }
}

// A continuous shoulder-to-waist profile and a short neck.
function torso(p) {
  const profile = [
    [1, 0.1, 0.1],
    [2.5, 7, 5.86],
    [5.7, 7.6, 6.32],
    [8, 7.38, 6.04, 0.1],
    [11.1, 7.07, 5.97],
    [14, 7.67, 6.16],
    [16.33, 8.65, 6.1],
    [17.94, 8.84, 5.57],
    [19, 7.99, 4.99],
    [20, 4.56, 3.96],
    [20.86, 3.28, 3.31],
    [24.59, 3.03, 3],
    [25.25, 0.01, 0.01],
  ]
  section(
    p,
    skin,
    profile,
    0.41,
    1,
    ([x, y, z], a) => {
      const back = cos(a) < 0
      const groove = back ? 0.44 * Math.exp((-x * x) / 1.85) : 0
      return [x, y, z + groove * smooth((y - 6) / 6)]
    },
    36,
  )
  oval(p, 0xedb293, 0, 7.6, 6.19, 0.26, 0.31, 0.14)
}

function waistband(p) {
  section(
    p,
    white,
    [
      [-5, 0.06, 0.06],
      [-4.75, 5.35, 5.63],
      [-3, 8.32, 7.26],
      [-0.2, 9.23, 7.56],
      [3.9, 8.45, 7.07],
      [4.16, 0.1, 0.1],
    ],
    0.3,
    0.84,
  )
  section(
    p,
    (v) => (v.y > 4.39 ? white : pearl),
    [
      [2.26, 0.1, 0.1],
      [2.41, 8.48, 7.31],
      [2.93, 8.74, 7.5],
      [4.19, 8.45, 7.33],
      [4.47, 8.57, 7.39],
      [5.72, 8.33, 7.09],
      [6.08, 7.94, 6.89],
      [6.1, 0.1, 0.1],
    ],
    0.41,
    0.93,
  )
  for (const s of [-1, 1]) {
    tube(
      p,
      pearl,
      [
        [0, 3.72, 7.64],
        [s * 1.67, 2.6, 8],
        [s * 2.76, 0.86, 8.63],
        [s * 1.89, 0.23, 8.97],
        [s * 0.48, 3.59, 8.94],
        [s * 0.91, -1.4, 8.23],
      ],
      0.335,
      0.105,
    )
    oval(p, seam, 0.91 * s, -1.48, 8.26, 0.36, 0.64, 0.37)
  }
  oval(p, white, 0, 3.72, 8.19, 0.79, 0.93, 0.74, 0.19)
}
function thigh(p) {
  const sections = [
    [-15.41, 0.12, 0.12],
    [-15.38, 6.04, 6.54],
    [-15.23, 6.25, 6.83],
    [-14.35, 6.21, 6.84],
    [-14.14, 6.09, 6.76],
    [-13.56, 6.04, 6.67],
    [-13.43, 6.08, 6.78],
    [-12.53, 5.94, 6.79],
    [-12.41, 5.87, 6.63],
    [-10.2, 5.64, 6.52],
    [-6.85, 5.39, 6.68],
    [-3.6, 5.18, 7.05],
    [-1.45, 4.98, 7.32],
    [0.27, 4.81, 7.36],
    [1.68, 4.44, 6.23],
    [2, 0.05, 0.05],
  ]
  section(
    p,
    (v, i) => {
      if (v.y < -15.32) return seam
      if (v.y < -14.26 || (v.y < -12.46 && v.y > -13.5)) return piping
      if (v.y < -12.33) return white
      return (i % 37 === 13 || i % 37 === 23) && v.y > -7 ? pearl : white
    },
    sections,
    0.355,
    0.84,
    null,
    36,
  )
}
function calf(p) {
  section(
    p,
    skin,
    [
      [-13.42, 0.3, 0.3],
      [-13, 2.64, 2.65],
      [-11.54, 3.09, 3.08],
      [-9.18, 2.84, 3.1, -0.16],
      [-6.36, 3.19, 3.68, -0.46],
      [-4.78, 3.32, 3.81, -0.52],
      [-2.01, 3.26, 3.51, -0.27],
      [0.55, 3.17, 3.26],
      [2, 2.88, 2.54],
      [2.7, 0.1, 0.1],
    ],
    0.34,
  )
}
function foot(p, s) {
  // Flattened sole, rounded heel and a higher instep tapering towards the toes.
  section(
    p,
    skin,
    [
      [-4.19, 0.07, 0.07, 2.11],
      [-4.13, 3.74, 6.6, 2.32],
      [-3.53, 4.18, 7.41, 2.73],
      [-2.11, 4.04, 7.55, 2.82],
      [-1, 3.7, 6.21, 1.9],
      [0.18, 3.44, 5.08, 1.26],
      [1.33, 3.04, 3.54, 0.34],
      [2.35, 2.62, 2.73],
      [2.67, 0.01, 0.01],
    ],
    0.48,
    0.81,
    ([x, y, z]) => [x - s * 0.34 * smooth((z - 2) / 5), y, z],
  )
  for (let j = 0; j < 4; j++) {
    const rx = j === 0 ? 1.69 : 1.29 - 0.092 * j
    oval(
      p,
      skin,
      s * [-2.41, -0.07, 1.76, 3.02][j],
      -2.87,
      9.61 - 0.2 * j * j,
      rx,
      1.29 - j * 0.045,
      1.74 - 0.12 * j,
      0.18,
    )
  }
}
function upperArm(p) {
  section(
    p,
    skin,
    [
      [-21.3, 0.1, 0.1],
      [-20.32, 2.78, 2.79],
      [-18.32, 2.94, 2.89],
      [-16.07, 3.41, 3.34],
      [-14.2, 3.48, 3.54],
      [-12.15, 3.24, 3.43],
      [-10.3, 3.07, 3.33],
      [-8, 3.3, 3.47, 0.11],
      [-4.97, 3.71, 3.69, 0.23],
      [-2, 3.86, 4.02],
      [0.3, 4, 4.19],
      [2.16, 3.45, 3.73],
      [3.33, 2.16, 2.48],
      [3.78, 0.1, 0.1],
    ],
    0.34,
  )
}
function fist(p, s) {
  // Rounded clenched fingers, knuckles and an inward wrapping thumb.
  const hand = group(p, 0, -10.51, 0.32)
  hand.rotation.y = 0.16 * s
  hand.rotation.z = 0.14 * s
  section(
    hand,
    skin,
    [
      [-4.66, 0.1, 0.1, 0.25],
      [-4.21, 2.93, 3.35, 0.29],
      [-2.83, 3.98, 4.13, 0.22],
      [-0.36, 4.21, 4.52],
      [1.76, 3.88, 4.12],
      [3.08, 2.87, 3.18],
      [3.19, 0.1, 0.1],
    ],
    0.44,
    0.8,
  )
  for (let i = 0; i < 3; i++) oval(hand, skin, -0.38 * s, -3, 2.51 - i * 2.27, 3.45, 1.93, 1.75, 0.14)
  oval(hand, skin, -2.73 * s, -0.7, 2.41, 2.1, 2.78, 2.68, 0.24).rotation.z = 0.72 * s
}
// Smooth rotation over the elbow and pin the upper fabric to the waist.
// Both outline and shaded mesh share these vertex attributes.
function bendSection(part, pivotY, weight) {
  const { position, normal } = part.children[0].geometry.attributes
  const source = position.clone(),
    direction = normal.clone(),
    v = new T.Vector3(),
    q = new T.Quaternion()
  const weights = Array.from({ length: position.count }, (_, i) => weight(position.getY(i)))
  return (rotation) => {
    for (let i = 0; i < position.count; i++) {
      if (!weights[i]) continue
      q.identity().slerp(rotation, weights[i])
      v.fromBufferAttribute(source, i)
      v.y -= pivotY
      v.applyQuaternion(q)
      position.setXYZ(i, v.x, v.y + pivotY, v.z)
      v.fromBufferAttribute(direction, i).applyQuaternion(q)
      normal.setXYZ(i, v.x, v.y, v.z)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

export const legSegment = 13.55

export function makeBody(root) {
  function part(parent, name, f, x = 0, y = 0) {
    const p = group()
    f(p)
    const mesh = bake(p, parent, false)
    mesh.name = name
    mesh.position.set(x, y, 0)
    return mesh
  }
  const hips = group(root)
  const belt = part(hips, 'waist', waistband)
  const chest = part(hips, 'chest', torso)
  const { head, blink } = makeHead(chest)
  head.name = 'head'
  head.scale.setScalar(0.777)
  const limbs = [-1, 1].map((s) => {
    const shoulder = part(chest, 'shoulder', upperArm, s * 7.66, 16.12)
    const elbow = part(shoulder, 'elbow', (p) => fist(p, s), 0, -10.43)
    const hip = part(hips, 'hip', thigh, s * 4.57)
    const knee = part(hip, 'knee', calf, 0, -legSegment)
    const ankle = part(knee, 'ankle', (p) => foot(p, s), 0, -legSegment)
    shoulder.scale.set(0.89, 0.98, 0.89)
    knee.scale.set(1.03, 1, 1.03)
    ankle.scale.set(1, 1, 0.79)
    const arm = bendSection(shoulder, elbow.position.y, (y) => smooth((-y - 6.74) / 7.38))
    const cloth = bendSection(hip, 0, (y) => smooth((y + 8) / 8))
    const hem = bendSection(hip, -legSegment, (y) => 0.32 * smooth((-y - 8) / 4.8))
    const counter = new T.Quaternion()
    return {
      s,
      shoulder,
      elbow,
      hip,
      knee,
      ankle,
      deform() {
        arm(elbow.quaternion)
        cloth(counter.copy(hip.quaternion).invert())
        hem(knee.quaternion)
      },
    }
  })
  return { hips, belt, chest, head, blink, limbs }
}

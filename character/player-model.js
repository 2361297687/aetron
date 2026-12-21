// Character proportions are in sculpt units (the whole figure is about 100 high).
// +Y points up, +Z points out of the face. All the body sections have closed backs.
import * as T from 'three'
import { PI, TAU, sin, cos, group, shape, bake, box, tube } from '../art.js'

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

// The chin sits forward of the neck. Pulling the underside back into the
// jaw leaves space between the cheek, ear and shoulder in a true side view.
const skull = [
  [-25, 0.01, 0.01, 11.8],
  [-24.55, 6, 4.12, 11.3],
  [-23.35, 11.9, 8.1, 9.8],
  [-21, 17.46, 13.55, 6.4],
  [-18.1, 21.38, 18.35, 3.39],
  [-14.5, 23.66, 20.91, 1.81],
  [-9, 24.45, 22.61, 0.06],
  [-4, 24.65, 23.5, -0.32],
  [2, 24.64, 24.6, -0.45],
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
    return (
      T.MathUtils.lerp(a[k], b[k], smooth(t)) + t * (1 - t) * (b[0] - a[0]) * (m * (1 - t) - n * t)
    )
  }
  const x = interp(1) * sin(theta)
  const z = interp(3) + interp(2) * signedPower(cos(theta), 1.19)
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
      0.23 * bulge(0, -13.65, 2.12, 1.34) +
      0.16 * bulge(0, -11, 1.7, 2.6) -
      0.86 * bulge(14.4, -10.18, 5.38, 4.13) +
      0.14 * bulge(0, -20.8, 3.2, 1.2)
    return [x, y, z + Math.max(0, cos(a)) * relief]
  })
  // Parameterize the artwork by longitude, not a flat screen-space plane.
  const uv = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= sides; i++) uv.push(0.5 + ((i / sides - 0.5) * TAU) / 2.5, j / rows)
  shape(p, g, 0xffffff, 0, 0, 0, 1, 1, 1, 0.61)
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
  // The tapered mark is under the character's right eye.
  path(
    '#c57667',
    'M -11.67 14.73 Q -10.44 15.21 -9.42 14.82 Q -10.52 17.27 -10.66 20.93 Q -11.97 17.49 -11.67 14.73',
  )
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const cheek = c.createRadialGradient(17, 15.52, 0.26, 17, 15.52, 6.5)
    cheek.addColorStop(0, '#fc7f7f77')
    cheek.addColorStop(1, '#ff847300')
    ellipse(cheek, 17, 15.55, 6.6, 3.18)
    // Inward-sloping brows, low inner corners and a heavy upper lid.
    path(
      '#281c19',
      'M 4.02 4.48 C 3.77 3.81 4.66 3.36 5.28 2.92 Q 13.22 -1.39 18.96 -.41 C 12.22 .24 8.78 5.76 4.02 4.48',
    )
    if (closed) {
      path(
        '#301e1e',
        'M 4.97 11.83 Q 11.3 14.05 20.4 9.23 Q 19.5 12.76 12.4 13.59 Q 6.3 13.87 4.97 11.83',
      )
    } else {
      const opening = new Path2D(
        'M 4.87 9.76 C 7.82 6.74 15.06 5.32 21.18 6.11 Q 21.35 12.52 16.79 14.99 Q 13.51 16.78 8.29 15.16 Q 5.76 14.49 5.04 9.16',
      )
      c.save()
      c.clip(opening)
      c.fillStyle = gradient(6.25, 14.4, '#968987', '#f1e9e8', '#fffdfc')
      c.fillRect(3, 4, 20, 14)
      ellipse('#241415', 12.54, 9.95, 6.03, 6.48)
      ellipse(
        gradient(6, 15.88, '#170d0b', '#301414', '#682d1b', '#ad5735'),
        12.53,
        9.96,
        5.54,
        5.96,
      )
      ellipse('#1c0e0b', 11.97, 9.58, 2.85, 4.17)
      ellipse('#fffdf9', 12.11 - 2.68 * side, 9.0, 1.14, 1.11)
      ellipse('#e4af95', 12.06 + 2.1 * side, 13.71, 0.49, 0.52)
      c.restore()
      path(
        '#241514',
        'M 4.16 10.16 Q 4.43 9.13 6.06 7.79 L 4.58 8.57 Q 9.83 3.36 21.41 4.81 Q 21.93 9.34 19.72 11.67 L 20.23 6.77 Q 10.17 6.21 4.16 10.16',
      )
      path('#382423', 'M 16.66 15.07 Q 18.92 13.54 19.54 11.82 Q 19.55 14.38 16.66 15.07')
    }
    c.restore()
  }
  path('#562d27', 'M -2.25 20.80 Q -.01 19.35 2.25 20.80 Q 0 20.14 -2.25 20.80')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Each lock is a closed tapered volume curving from the crown towards
// the temples, fringe or nape. Angles are measured from the face centre.
function hair(p) {
  // Sweep the upper hair back, then narrow it behind the ear.
  function contour(x, y, z) {
    const back = smooth(-z / 21)
    const nape = smooth((-y - 4) / 21)
    return [
      x * (1 - 0.09 * nape),
      y + back * nape * 1.2 + 0.93 * smooth(z / 24),
      z * (1.04 - 0.06 * back - 0.2 * nape) - 0.85,
    ]
  }
  const cap = surface(80, 24, (a, t) => {
    const edge =
      1.18 + 0.78 * smooth((Math.abs(a) - 0.62) / 0.74) + 0.45 * smooth((Math.abs(a) - 1.53) / 0.84)
    const phi = edge * (1 - t)
    const r = 26.62
    return contour(r * sin(phi) * sin(a), r * cos(phi) + 0.93, r * sin(phi) * cos(a) - 1.23)
  })
  shape(p, cap, 0x12141b, 0, 0, 0, 1, 1, 1, 0.41)
  function lock(angle, end, sweep, width, depth, start = 0.05, bend = 0, flare = 0) {
    const sides = 24
    const g = surface(sides, 22, (a, t) => {
      const u = 1 - t,
        phi = start + u * (end - start)
      const swell = sin(PI * t) ** 0.73
      const azimuth =
        angle +
        sweep * (u ** 3.2 - 0.5) +
        bend * sin(PI * u) +
        width * sin(a) * Math.min(1, swell * 1.42)
      const r = 26.2 + depth * swell * (0.6 + 0.57 * cos(a)) + flare * u ** 4
      return contour(
        r * sin(phi) * sin(azimuth),
        1.61 + 1.082 * r * cos(phi),
        -1.46 + r * sin(phi) * cos(azimuth),
      )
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
  // Fine flyaways follow the rounded crown in profile.
  for (let k = 0; k < 2; k++) {
    const arc = new T.CubicBezierCurve3(
      new T.Vector3(1, 29.42, 6),
      new T.Vector3(0.21, 36, 3.4),
      new T.Vector3(-0.58, 36 + k, -5),
      new T.Vector3(1 - 4 * k, 33.32 - k * 1.93, -11 - 4 * k),
    )
    const tip = surface(8, 20, (a, t) => {
      const center = arc.getPoint(t),
        width = 0.56 * (1 - t) + 0.012
      return [center.x + cos(a) * width, center.y - sin(a) * width, center.z]
    })
    shape(p, tip, 0x282934, 0, 0, 0)
  }
  // Short lower layer under the ears and across the neck.
  for (let j = 0; j <= 10; j++) {
    const a = 1.68 + j * 0.292
    lock(
      a,
      2.287 + 0.327 * sin((j * PI) / 10) + 0.045 * cos(6.1 * a),
      0.28 * sin(3 * a),
      0.29,
      3.6,
      1.25,
      0.08,
      2.34,
    )
  }
  for (let j = 0; j < 10; j++) {
    const a = 1.45 + j * 0.376
    lock(
      a,
      1.91 + 0.42 * sin((j * PI) / 9) + 0.044 * cos(j * 4),
      0.26 * cos(2.2 * a),
      0.38,
      4.82,
      0.025,
      0.11 * sin(j),
      2.59,
    )
  }
  // Layered side-swept fringe with asymmetrical tips.
  for (const s of [-1, 1]) {
    // Side locks run in front of the ears then curl gently into the jaw.
    const curve = new T.CubicBezierCurve3(
      new T.Vector3(20 * s, 16, 13),
      new T.Vector3(26.65 * s, 2, 10.75),
      new T.Vector3(24.8 * s, -15, 5.9),
      new T.Vector3(19.85 * s, -19.72, 11.88),
    )
    const strand = surface(20, 20, (a, t) => {
      const pt = curve.getPoint(1 - t)
      const size = sin(PI * t) ** 0.84
      return [pt.x + 3.42 * size * sin(a), pt.y, pt.z + 3.46 * size * cos(a)]
    })
    shape(
      p,
      strand,
      (v, i) => [0x15171f, 0x1f212a, 0x252734, 0x1e2028, 0x22252f][i % 5],
      0,
      0,
      0,
      1,
      1,
      1,
      0.28,
    )
    lock(1.48 * s, 1.844, 0.16 * s, 0.379, 4.66, 0.032, -0.058 * s, 3.69)
  }
  lock(-1.244, 1.445, -0.48, 0.363, 5.76, 0.03, 0.092, 6.41)
  lock(-1.014, 1.765, 0.258, 0.336, 5.42, 0.031, -0.085, 3.84)
  lock(-0.636, 1.797, 0.582, 0.353, 5.7, 0.04, -0.113, 4.93)
  lock(0.131, 1.803, 0.524, 0.441, 6.03, 0.03, -0.282, 5.46)
  lock(0.658, 1.79, 0.549, 0.407, 6.25, 0.021, -0.149, 5.46)
  lock(1.097, 1.665, 0.706, 0.36, 5.73, 0.031, -0.146, 6.37)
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
    const ear = group(base, 26.03 * s, -10.67, -1.65)
    ear.rotation.y = s * 1.08
    oval(ear, skin, 0, 0, 0, 4.21, 5.68, 3.67, 0.42)
    oval(ear, peach, 0.27 * s, -0.33, 2.94, 2.74, 3.7, 0.94)
    tube(
      ear,
      0xc7754e,
      [
        [1.76 * s, 0.12, 3.57],
        [1.22 * s, 1.73, 3.58],
        [-0.16 * s, 1.74, 3.73],
        [-1.21 * s, 0.16, 3.84],
      ],
      0.43,
    )
    oval(ear, skin, -1.19 * s, -1.55, 3.65, 1.23, 1.58, 0.6)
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
    [5.7, 7.6, 7.57],
    [8, 8.03, 8.18, 0.57],
    [11.1, 7.79, 7.61, 0.23],
    [14, 7.83, 6.97, 0.22],
    [16.33, 8.65, 6.7],
    [17.94, 8.84, 5.57],
    [19, 7.99, 4.99],
    [20, 4.56, 3.96],
    [20.86, 3.28, 3.31],
    [26.4, 3.03, 3],
    [27.06, 0.01, 0.01],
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
  oval(p, 0xedb293, 0, 7.6, 8.65, 0.26, 0.31, 0.14)
}

const red = 0xe44124,
  gold = 0xffb930,
  cream = 0xffebaa,
  navy = 0x34487c,
  leather = 0x713521,
  indigo = 0x202d56

function tunic(p) {
  section(
    p,
    (v) => (v.y < 5.5 ? 0xb42c16 : v.y < 6.35 ? gold : red),
    [
      [3.96, 0.1, 0.1],
      [4.11, 9.33, 9.5],
      [5.44, 9.38, 9.55],
      [5.62, 9.35, 9.5],
      [6.25, 9.28, 9.49],
      [6.45, 9.25, 9.47],
      [8, 9.18, 9.52, 0.42],
      [12, 8.82, 8.4, 0.35],
      [16.5, 9.53, 7.57],
      [18, 9.48, 6.53],
      [19.7, 7.87, 5.4],
      [20.65, 4.49, 4],
      [20.7, 0.1, 0.1],
    ],
    0.38,
    0.93,
  )
  // Fold the gold collar into a point at the chest.
  section(
    p,
    (v) => (v.y < 16 ? 0xf4901b : gold),
    [
      [16.7, 4.9, 4.5],
      [17.2, 8.6, 7.6],
      [18.5, 8.22, 7.38],
      [19.3, 7.9, 7.1],
      [20.37, 6.74, 5.8],
      [21.16, 6.26, 5.46],
      [21.35, 3.5, 3.5],
    ],
    0.29,
    1,
    ([x, y, z], a, t) => {
      const fold = Math.max(0, cos(a)) ** 6 * (1 - t)
      return [x, y - fold * 4.8, z + fold * 2.32]
    },
  )
  for (const s of [-1, 1]) {
    tube(
      p,
      cream,
      [
        [s * 5.9, 18.85, 4.94],
        [s * 3.7, 17.48, 7.22],
        [0, 14.2, 8.98],
      ],
      0.33,
    )
  }
  const clasp = group(p, 0, 12.95, 9.16)
  clasp.rotation.set(0.22, 0, PI / 4)
  box(clasp, leather, 0, 0, 0, 3.76, 3.76, 0.8, 0.22)
  box(clasp, gold, 0, 0, 0.5, 3.18, 3.18, 0.54)
  box(clasp, 0x30afaa, 0, 0, 0.87, 1.88, 1.88, 0.4)
}

function sleeve(p) {
  section(
    p,
    (v) => (v.y < -7.8 ? 0xa73018 : v.y < -6.6 ? cream : red),
    [
      [-8.48, 3.5, 3.55],
      [-8.38, 4.68, 4.77],
      [-7.92, 4.79, 4.86],
      [-7.76, 4.79, 4.85],
      [-6.73, 4.63, 4.78],
      [-6.55, 4.55, 4.68],
      [-4.1, 4.51, 4.64],
      [-0.5, 4.88, 4.99],
      [2.21, 4.12, 4.41],
      [3.82, 2.63, 2.91],
      [4.42, 0.1, 0.1],
    ],
    0.35,
  )
}

function trailBelt(p) {
  section(
    p,
    (v) => (v.y > 2 ? leather : navy),
    [
      [-5.2, 0.1, 0.1],
      [-4.85, 5.72, 5.94],
      [-3, 8.78, 7.58],
      [0, 9.41, 7.89],
      [1.94, 9.37, 7.72],
      [2.15, 9.54, 7.89],
      [5.42, 9.05, 7.71],
      [5.84, 8.76, 7.52],
      [6, 0.1, 0.1],
    ],
    0.34,
    0.84,
  )
  for (const s of [-1, 1]) {
    box(p, 0xa55125, s * 5.2, 3.41, 6.82, 1.38, 3.81, 1.44, 0.16).rotation.y = s * 0.42
    oval(p, gold, s * 5.35, 3.56, 7.46, 0.39, 0.4, 0.34)
  }
  box(p, gold, 0, 3.28, 8.01, 5.54, 3.61, 1.04, 0.27)
  box(p, leather, 0, 3.28, 8.61, 3.52, 1.91, 0.32)
  box(p, gold, 1.52, 3.28, 8.89, 2.79, 0.59, 0.39)
}

function trailLeg(p, s) {
  section(
    p,
    (v) => (v.y < -16 ? indigo : v.y < -15 ? gold : v.y < -13.5 ? indigo : navy),
    [
      [-16.74, 0.1, 0.1],
      [-16.65, 6.32, 7.69],
      [-16.17, 6.5, 7.82],
      [-15.91, 6.51, 7.82],
      [-15.19, 6.47, 7.81],
      [-14.92, 6.47, 7.81],
      [-13.6, 6.32, 7.78],
      [-13.35, 6.02, 7.51],
      [-10.21, 6.1, 7.72],
      [-6.8, 5.71, 7.94],
      [-3, 5.39, 8.29],
      [0.31, 5.08, 8.43],
      [2, 0.1, 0.1],
    ],
    0.39,
    0.85,
  )
  const pocket = group(p, s * 5.37, -8.18, 2.68)
  pocket.rotation.y = s * 1.24
  box(pocket, indigo, 0, 0, 0, 6.82, 6.62, 1.68, 0.2)
  box(pocket, 0x52669b, 0, 2, 0.68, 7.18, 2.45, 1.14, 0.2)
  oval(pocket, gold, 0, 1.88, 1.42, 0.58, 0.58, 0.32)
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
    ([x, y, z]) => [x, y, z * 1.15],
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
  for (let i = 0; i < 3; i++)
    oval(hand, skin, -0.38 * s, -3, 2.51 - i * 2.27, 3.45, 1.93, 1.75, 0.14)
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
  const shirt = part(chest, 'tunic', tunic)
  const band = part(belt, 'belt', trailBelt)
  const { head, blink } = makeHead(chest)
  head.name = 'head'
  head.scale.set(0.777, 0.777, 0.779)
  belt.scale.z = 1.215
  const limbs = [-1, 1].map((s) => {
    const shoulder = part(chest, 'shoulder', upperArm, s * 7.66, 16.12)
    shoulder.position.z = -0.42
    const elbow = part(shoulder, 'elbow', (p) => fist(p, s), 0, -10.43)
    const hip = part(hips, 'hip', thigh, s * 4.57)
    const cuff = part(shoulder, 'sleeve', sleeve)
    const shorts = part(hip, 'shorts', (p) => trailLeg(p, s))
    const knee = part(hip, 'knee', calf, 0, -legSegment)
    const ankle = part(knee, 'ankle', (p) => foot(p, s), 0, -legSegment)
    shoulder.scale.set(0.89, 0.98, 0.89)

    knee.scale.set(1.1, 1, 0.99)
    ankle.scale.set(1.08, 1, 0.735)
    const arm = bendSection(shoulder, elbow.position.y, (y) => smooth((-y - 6.74) / 7.38))
    const bendSleeve = bendSection(cuff, elbow.position.y, (y) => smooth((-y - 6.74) / 7.38))
    const counter = new T.Quaternion()
    function legCloth(mesh) {
      const cloth = bendSection(mesh, 0, (y) => smooth((y + 8) / 8))
      const hem = bendSection(mesh, -legSegment, (y) => 0.32 * smooth((-y - 8) / 4.8))
      return () => {
        cloth(counter.copy(hip.quaternion).invert())
        hem(knee.quaternion)
      }
    }
    const baseLeg = legCloth(hip),
      dressedLeg = legCloth(shorts)
    return {
      s,
      shoulder,
      elbow,
      hip,
      knee,
      ankle,
      dress(top, bottom) {
        cuff.visible = top
        shorts.visible = bottom
        showBase(hip, !bottom)
      },
      deform() {
        arm(elbow.quaternion)
        if (cuff.visible) bendSleeve(elbow.quaternion)
        if (shorts.visible) dressedLeg()
        else baseLeg()
      },
    }
  })
  // Hide the original fabric and its outline without hiding the leg joints.
  function showBase(part, visible) {
    for (const child of part.children) if (child.isMesh) child.visible = visible
  }
  function dress(top, bottom) {
    shirt.visible = top
    band.visible = bottom
    showBase(belt, !bottom)
    for (const limb of limbs) limb.dress(top, bottom)
  }
  dress(false, false)
  return { hips, belt, chest, head, blink, limbs, dress }
}

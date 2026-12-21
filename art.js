import * as T from 'three'
export const PI = Math.PI,
  TAU = 2 * PI,
  { sin, cos, sqrt } = Math,
  V = T.Vector3
let seed = 3812
export const r = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const rand = (a, b) => a + (b - a) * r(),
  pick = (list) => list[Math.floor(r() * list.length)]
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent?.add(o)
  return o
}
const sphere = new T.SphereGeometry(1, 14, 9),
  small = new T.SphereGeometry(1, 6, 4),
  cube = new T.BoxGeometry()
const tiny = new T.OctahedronGeometry(1)
tiny.setIndex(Array.from({ length: 24 }, (_, i) => i))
const cache = new Map()
function cached(id, f) {
  if (!cache.has(id)) cache.set(id, f())
  return cache.get(id)
}
export function shape(p, g, c, x, y, z, a = 1, b = 1, d = 1, ink = 0) {
  const o = group(p, x, y, z)
  o.scale.set(a, b, d)
  o.part = { g, c, ink }
  return o
}
export function ball(p, c, x, y, z, a, b = a, d = a, i = 0) {
  return shape(p, a < 0.103 && i === 0 ? tiny : a < 0.37 ? small : sphere, c, x, y, z, a, b, d, i)
}
export function box(p, c, x, y, z, a, b, d, i = 0) {
  return shape(p, cube, c, x, y, z, a, b, d, i)
}
export function cyl(p, c, x, y, z, a, b, h, n = 16, i = 0) {
  return shape(
    p,
    cached(['c', a / b, n].join(), () => new T.CylinderGeometry(a / b, 1, 1, n)),
    c,
    x,
    y,
    z,
    b,
    h,
    b,
    i,
  )
}
export function rod(p, c, start, end, w, tip = w, n = 8, i = 0) {
  const a = new V(...start),
    b = new V(...end),
    mid = a.clone().lerp(b, 0.5)
  const o = cyl(p, c, ...mid.toArray(), tip, w, b.distanceTo(a), n, i)
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), b.sub(a).normalize())
  return o
}
export function loop(p, c, x, y, z, w, t, i = 0) {
  return shape(
    p,
    cached('l' + t / w, () => new T.TorusGeometry(1, t / w, 7, 36)),
    c,
    x,
    y,
    z,
    w,
    w,
    w,
    i,
  )
}
export function tube(p, c, points, width, i = 0, n = 16) {
  const curve = new T.CatmullRomCurve3(points.map((a) => new V(...a)))
  return shape(p, new T.TubeGeometry(curve, n, width, 7), c, 0, 0, 0, 1, 1, 1, i)
}
// A turned profile with an optional hand-shaped silhouette.
export function lathe(p, c, profile, ink = 0, warp, n = 48) {
  const g = new T.LatheGeometry(
    profile.map((v) => new T.Vector2(...v)),
    n,
  )
  if (warp) {
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const v = new V().fromBufferAttribute(pos, i)
      warp(v, (TAU * Math.floor(i / profile.length)) / n, i % profile.length)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
  }
  return shape(p, g, c, 0, 0, 0, 1, 1, 1, ink)
}
const canvas = document.createElement('canvas')
canvas.width = canvas.height = 256
const ctx = canvas.getContext('2d', { willReadFrequently: true })
ctx.fillStyle = '#888'
ctx.fillRect(0, 0, 256, 256)
for (let i = 0; i < 16000; i++) {
  ctx.fillStyle = r() < 0.5 ? '#ffffff47' : '#00000047'
  ctx.fillRect(r() * 256, r() * 256, r() * 4 + 1, r() * 2 + 1)
}
// The red channel retains the paper grain. Green records small, tapered
// foliage strokes for the sunlit canopy and grass clumps.
const marks = document.createElement('canvas')
marks.width = marks.height = 256
const pen = marks.getContext('2d')
pen.fillStyle = '#808080'
pen.fillRect(0, 0, 256, 256)
for (let i = 0; i < 1150; i++) {
  const x = (i * 431.801) % 256,
    y = 128 + 128 * sin(i * 93.51)
  pen.save()
  pen.translate(x, y)
  pen.rotate(2.4 * i)
  pen.fillStyle = i % 3 === 0 ? '#ffffffaa' : '#00000059'
  const size = 5 + 4 * cos(i * 1.09)
  pen.beginPath()
  pen.moveTo(-size, 0)
  pen.quadraticCurveTo(0.3 * size, -size, size, 0)
  pen.quadraticCurveTo(0.5 * size, 0.73 * size, -size, 0)
  pen.fill()
  pen.restore()
}
const field = ctx.getImageData(0, 0, 256, 256),
  leaves = pen.getImageData(0, 0, 256, 256)
for (let i = 1; i < field.data.length; i += 4) field.data[i] = leaves.data[i]
ctx.putImageData(field, 0, 0)
const grain = new T.CanvasTexture(canvas)
grain.anisotropy = 4
grain.wrapS = grain.wrapT = T.RepeatWrapping
export const paint = new T.MeshLambertMaterial({ vertexColors: true })
paint.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: grain }
  s.vertexShader =
    'varying vec3 artPos;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nartPos=position;')
  s.fragmentShader =
    'varying vec3 artPos; uniform sampler2D grain;\n' +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 paper=artPos.xz+artPos.y*vec2(.389,.812);
 vec2 brush=texture2D(grain,paper*.41).rg-.5;
 vec2 glaze=texture2D(grain,paper*.11).rg-.5;
 float canopy=smoothstep(.06,.16,diffuseColor.g-diffuseColor.r);
 float timber=smoothstep(.06,.28,diffuseColor.r-diffuseColor.g);
 float rings=texture2D(grain,vec2(paper.x*.16,paper.y*.87+.052*sin(artPos.x*6.))).r-.5;
 diffuseColor.rgb*=1.+.26*brush.r+.16*glaze.r+timber*.21*rings+canopy*(.46*brush.g+.20*glaze.g);
 diffuseColor.rgb+=vec3(.048,.034,.002)*canopy*smoothstep(.19,.48,brush.g);
 `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
 float sun=dot(normal, normalize((viewMatrix*vec4(-.42,.83,.36,0.)).xyz));
 outgoingLight*=.91+.09*smoothstep(.05,.15,sun)+.055*smoothstep(.74,.82,sun);
 #include <opaque_fragment>`,
      )
}
const outline = new T.MeshBasicMaterial({ color: 0x42242a, side: T.BackSide })
outline.onBeforeCompile = (s) => {
  s.vertexShader =
    'attribute float ink;\n' +
    s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position+normal*ink;')
}
// Batch the little pieces into one painted mesh and one ink pass per prop.
export function bake(root, parent, shadows = true) {
  root.updateMatrixWorld(true)
  let count = 0,
    ni = 0,
    no = 0
  root.traverse((o) => {
    if (o.part) {
      let { g, ink } = o.part
      count += g.attributes.position.count
      ni += g.index.count
      if (ink) no += g.index.count
    }
  })
  const pos = new Float32Array(count * 3),
    nor = new Float32Array(count * 3),
    col = new Float32Array(count * 3),
    width = new Float32Array(count)
  const idx = new Uint32Array(ni),
    edges = new Uint32Array(no)
  let k = 0,
    j = 0,
    e = 0
  const v = new V(),
    d = new V(),
    nm = new T.Matrix3(),
    color = new T.Color()
  root.traverse((o) => {
    if (!o.part) return
    const { g, c, ink } = o.part,
      { position, normal } = g.attributes
    const dyn = typeof c === 'function'
    if (!dyn) color.set(c)
    nm.getNormalMatrix(o.matrixWorld)
    for (let h of g.index.array) {
      idx[j++] = k + h
      if (ink) edges[e++] = k + h
    }
    for (let a = 0; a < position.count; a++, k++) {
      v.fromBufferAttribute(position, a)
      if (dyn) color.set(c(v, a))
      v.applyMatrix4(o.matrixWorld).toArray(pos, k * 3)
      d.fromBufferAttribute(normal, a)
        .applyNormalMatrix(nm)
        .toArray(nor, k * 3)
      color.toArray(col, k * 3)
      width[k] = ink
    }
  })
  const obj = group(parent),
    geo = new T.BufferGeometry()
  for (const [key, data] of Object.entries({ position: pos, normal: nor, color: col, ink: width }))
    geo.setAttribute(key, new T.BufferAttribute(data, key === 'ink' ? 1 : 3))
  geo.setIndex(new T.BufferAttribute(idx, 1))
  const surface = new T.Mesh(geo, paint)
  surface.castShadow = shadows
  surface.receiveShadow = true
  obj.add(surface)
  if (no) {
    const edge = new T.BufferGeometry()
    edge.attributes = geo.attributes
    edge.setIndex(new T.BufferAttribute(edges, 1))
    const lines = new T.Mesh(edge, outline)
    obj.add(lines)
  }
  return obj
}

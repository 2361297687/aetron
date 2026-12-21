import * as T from 'three'
import { r, rand, pick, TAU, PI, sin, cos, group, ball, box, rod, bake, paint } from '../art.js'
import { landscape } from './surface.js'
import { receiveFootsteps } from '../character/shadow.js'
import { deckHeight, leftBank, rightBank, crossings, lanes, laneX, laneZ, road } from './layout.js'
// Extend the painted landscape well beyond even the corners of the walking grid.
const west = -64,
  east = 64,
  north = -64,
  south = 64
const s = 32,
  can = document.createElement('canvas')
can.width = s * (east - west)
can.height = s * (south - north)
const c = can.getContext('2d', { willReadFrequently: true })
c.scale(s, s)
c.translate(-west, -north)
function oval(x, z, a, b, color, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, z, a, b, angle, 0, TAU)
  c.fill()
}
export function ao(x, z, a, b = a, alpha = 0.64) {
  c.save()
  c.translate(x, z)
  c.scale(a, b)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(49,24,16,' + alpha + ')')
  g.addColorStop(0.66, 'rgba(64,43,13,' + alpha * 0.58 + ')')
  g.addColorStop(1, '#45251500')
  oval(0, 0, 1, 1, g)
  c.restore()
}
function pebble(x, z, w, h, side = false) {
  const points = [],
    n = 8,
    ang = rand(-0.35, 0.35) + (side ? PI / 2 : 0)
  for (let i = 0; i < n; i++) {
    const a = (TAU * (i + 0.5)) / n
    const dx = Math.sign(cos(a)) * Math.pow(Math.abs(cos(a)), 0.58) * w * rand(0.81, 1.05)
    const dz = Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.58) * h * rand(0.79, 1)
    points.push([x + dx * cos(ang) - dz * sin(ang), z + dz * cos(ang) + dx * sin(ang)])
  }
  function layer(off, col) {
    c.fillStyle = col
    c.beginPath()
    c.moveTo((points[0][0] + points[7][0]) / 2 + off, (points[0][1] + points[7][1]) / 2 + off)
    points.forEach(([u, v], j) => {
      const [m, n] = points[(j + 1) % 8]
      c.quadraticCurveTo(u + off, v + off, (u + m) / 2 + off, (v + n) / 2 + off)
    })
    c.fill()
  }
  layer(0.052, '#b77b4ad0')
  layer(0.025, '#d3a373')
  layer(-0.02, '#fff1bd')
  const shade = c.createLinearGradient(x - w * 0.8, z - h, x + w * 0.65, z + h)
  shade.addColorStop(0, pick(['#ffebb8', '#ffe6ad', '#f2cd99', '#ffdda4', '#ffebbb']))
  shade.addColorStop(1, '#eabb82')
  layer(0, shade)
  const q = points[5]
  if (w > 0.24 && Math.sin(x * 132 + z * 93) > 0.36) {
    c.beginPath()
    c.moveTo(q[0], q[1])
    c.lineTo(q[0] + 0.026, q[1] + h * 0.37)
    c.lineTo(q[0] + 0.003, q[1] + h * 0.56)
    c.strokeStyle = '#aa744f99'
    c.lineWidth = 0.025
    c.stroke()
  }
}
export async function paintGround(progress) {
  c.fillStyle = '#90c83b'
  c.fillRect(west, north, east - west, south - north)
  // A repeating, seamless painted swatch avoids thousands of off-road strokes.
  const patch = document.createElement('canvas')
  patch.width = patch.height = s * 9
  const brush = patch.getContext('2d', { willReadFrequently: true })
  brush.scale(s, s)
  for (let i = 0; i < 6400; i++) {
    const x = r() * 9,
      z = r() * 9,
      large = i < 1550
    const a = large ? r() ** 3 * 0.9 + 0.055 : rand(0.02, 0.105)
    const angle = r() * PI
    brush.fillStyle = large
      ? pick(['#fff34723', '#e2ed4529', '#34923328', '#3d97221c'])
      : pick(['#fff77e66', '#74a42288', '#5daa3088', '#c5ee4566'])
    for (const dx of [0, x < 4.5 ? 9 : -9])
      for (const dz of [0, z < 4.5 ? 9 : -9]) {
        if (x + dx < -a || x + dx > 9 + a || z + dz < -a || z + dz > 9 + a) continue
        brush.beginPath()
        brush.ellipse(x + dx, z + dz, a, a * (large ? 0.7 : 0.4), angle, 0, TAU)
        brush.fill()
      }
  }
  for (let x = west; x < east; x += 9)
    for (let z = north; z < south; z += 9) c.drawImage(patch, x, z, 9, 9)
  await progress(16)
  for (let i = 0; i < 580000; i++) {
    if (i && i % 145000 === 0) await progress(16 + (3 * i) / 145000)
    const x = rand(west, east),
      z = rand(north, south),
      d = road(x, z)
    if (d > 2.27) continue
    const a = rand(0.16, 0.44) * Math.min(1, (2.35 - d) * 1.25)
    if (d < 1.84 + rand(-0.15, 0.26))
      oval(
        x,
        z,
        a,
        a * 0.85,
        d > 1.72
          ? pick(['#bfa731aa', '#d8ac57bb', '#d1bb4eaa'])
          : pick(['#eab86e', '#efc67e', '#efc47b', '#f8cd87']),
      )
  }
  await progress(28)
  for (let i = 0; i < 242000; i++) {
    const x = rand(west, east),
      z = rand(north, south),
      d = road(x, z)
    if (d < 1.92)
      oval(
        x,
        z,
        rand(0.01, 0.1),
        rand(0.01, 0.043),
        pick(['#ba804645', '#fffddc65', '#ffefbd55']),
        r() * PI,
      )
  }
  for (let i = west; i < east; i += 0.58) {
    for (const sign of [-1, 1]) {
      const v = rand(1.57, 1.8) * sign
      for (const z of crossings)
        if (lanes.every((x) => Math.abs(i - x) > 2.3) && r() > 0.2)
          pebble(i, laneZ(i, z) + v, rand(0.21, 0.32), rand(0.1, 0.17))
      for (const x of lanes)
        if (crossings.every((z) => Math.abs(i - z) > 2.3) && r() > 0.24)
          pebble(laneX(x, i) + v, i, rand(0.2, 0.31), rand(0.08, 0.17), true)
    }
  }
  await progress(32)
  for (let a = west; a < east; a += 0.74)
    for (let b = north; b < south; b += 0.52) {
      const x = a + rand(-0.09, 0.09),
        z = b + rand(-0.1, 0.1),
        d = road(x, z)
      if (d < 1.42 && r() < (Math.hypot(x, z) < 2.48 ? 0.86 : 0.4))
        pebble(x, z, rand(0.18, 0.37), rand(0.13, 0.25), false)
    }
  // Broken rows of longer grass along the verges, with occasional exposed grit.
  for (let n = 0; n < 30000; n++) {
    const l = n % 4,
      u = ((n * 1.6191) % 128) - 64
    const dist = 1.82 + 0.4 * (1 + sin(n * 3.416))
    const side = sin(n * 2.465) > 0 ? -1 : 1
    const x = n % 5 < 3 ? u : laneX(lanes[l], u) + dist * side
    const z = n % 5 < 3 ? laneZ(u, crossings[n % 3]) + dist * side : u
    if (road(x, z) < 1.91) continue
    oval(x, z, 0.086, 0.027, '#4f802b80', n)
    oval(x - 0.017, z - 0.012, 0.083, 0.023, n % 2 ? '#e5ed619f' : '#a4dd369f', n)
  }
  for (let i = 0; i < 88000; i++) {
    const x = rand(west, east),
      z = rand(north, south)
    oval(x, z, r() * 0.027 + 0.005, 0.013, pick(['#3826042b', '#ffffd840']))
  }
}
// Flat worn stones set flush with the ground, so the walkway does not
// introduce a new step between the path and the door.
export function doorstep(x, z, angle, size) {
  c.save()
  c.translate(x, z)
  c.rotate(-angle)
  c.scale(size, size)
  for (let i = 0; i < 5; i++) {
    const d = 0.77 + i * 0.42
    const u = x + d * size * sin(angle),
      v = z + d * size * cos(angle)
    if (road(u, v) < 1.55 || (u > leftBank && u < rightBank)) break
    c.save()
    c.translate(0.056 * sin(4 * i), d)
    c.rotate(0.081 * sin(i * 9 + x))
    const width = 1.13 - 0.08 * i
    oval(0, 0, width * 0.78, 0.38, '#b78644aa')
    for (const [color, dy] of [
      ['#98623d', 0.05],
      ['#ffe6a4', -0.05],
      ['#e7bf87', 0],
    ]) {
      c.fillStyle = color
      c.beginPath()
      c.roundRect(-width / 2, dy - 0.16, width, 0.31, 0.092)
      c.fill()
    }
    c.restore()
  }
  c.restore()
}
export function ground(scene) {
  const texture = new T.CanvasTexture(can)
  texture.colorSpace = T.SRGBColorSpace
  const surface = landscape(texture)
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping
  for (const [a, b] of [
    [-160, leftBank],
    [rightBank, 160],
  ]) {
    const g = new T.PlaneGeometry(b - a, 320),
      uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (a - west + (b - a) * uv.getX(i)) / (east - west),
        0.5 + ((uv.getY(i) - 0.5) * 320) / (south - north),
      )
    const m = new T.Mesh(g, surface)
    m.receiveShadow = true
    m.rotation.x = -PI / 2
    m.position.x = (a + b) / 2
    scene.add(m)
  }
  const time = { value: 0 },
    water = new T.Mesh(
      new T.PlaneGeometry(rightBank - leftBank + 0.2, 320),
      new T.ShaderMaterial({
        uniforms: { time },
        vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
        fragmentShader: `varying vec3 wp;uniform float time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 p=wp.xz;float t=time*.55;float bank=min(abs(p.x-8.9),abs(p.x-13.5));
 vec2 q=vec2(p.x-p.y,p.x+p.y)*vec2(1.6,9.);
 float n=noise(q+vec2(t,t*.5)+noise(p*4.-t)*1.6)*.7+noise(q*.54-t)*.3;
 vec3 col=mix(vec3(.015,.48,.91),vec3(.08,.84,.98),clamp(n*1.3-.27+max(0.,1.-bank)*.6,0.,1.));
 col=mix(col,vec3(.72,.99,1.),smoothstep(.72,.77,n)*.95);
 col*=.72+.28*smoothstep(0.,.7,bank);float span=min(abs(p.y),abs(abs(p.y)-16.));
 col*=.62+.38*smoothstep(1.,2.1,span);
 float ribbon=noise(p*vec2(4.2,1.9)+vec2(sin(t),-t));
 float froth=1.-smoothstep(.018,.068,abs(bank-.14-.26*ribbon));
 col=mix(col,vec3(.88,1.,.94),.85*froth);
 col+=.08*smoothstep(.42,.74,ribbon)*smoothstep(.3,1.,bank);
 if(abs(bank-.4-n*.36)<.025)col=vec3(.76,.98,1.);
 gl_FragColor=vec4(col,1.);}`,
      }),
    )
  water.position.set((leftBank + rightBank) / 2, -0.68, 0)
  water.rotation.x = -PI / 2
  scene.add(water)
  return time
}
export function bridge(scene) {
  const p = group()
  for (const [x, side] of [
    [leftBank, 1],
    [rightBank, -1],
  ]) {
    box(p, 0x857768, x - side * 0.26, -0.54, 0, 0.56, 1, 320)
    for (let z = north; z < south; z += 0.54) {
      const w = rand(0.23, 0.46)
      ball(p, pick([0xbbbbb0, 0xe1cfb0, 0x929695, 0xd8c9bb]), x, -0.37, z, w, 0.38, 0.41, 0.014)
      ball(
        p,
        pick([0x7cc638, 0x93ce35, 0x9cce39]),
        x - 0.04 * side,
        crossings.some((c) => Math.abs(z - c) < 1.9) ? -0.21 : -0.08,
        z,
        0.25,
        0.16,
        0.48,
      )
      if (r() < 0.55) ball(p, 0x80898b, x + w * side, -0.65, z + 0.3, 0.34, 0.19, 0.27)
    }
  }
  bake(p, scene)
  for (const z of crossings) woodenBridge(scene, z)
}
function woodenBridge(scene, center) {
  const p = group()
  const wood = 0x814225
  for (let j = 0; j < 15; j++) {
    const x = 8.72 + j * 0.35
    const plank = group(p, x, deckHeight(x), 0)
    plank.rotation.z = Math.atan((deckHeight(x + 0.175) - deckHeight(x - 0.175)) / 0.35)
    box(
      plank,
      pick([0xdf9651, 0xd8863d, 0xe6a654]),
      0,
      -0.065,
      0,
      0.348,
      0.13,
      rand(2.92, 3.12),
      0.008,
    )
    box(plank, 0xf9bd75, -0.154, 0.003, 0, 0.023, 0.009, 2.86)
    for (let k = 0; k < 3; k++) {
      box(
        plank,
        k === 0 ? 0xb87039 : 0xf5b367,
        0.095 * sin(k * 4 + j),
        0.005,
        0.23 * cos(j + k),
        0.009,
        0.004,
        0.74 + 0.41 * sin(j - k),
      ).rotation.y = 0.04 * sin(j + k)
    }
    for (let sign of [-1, 1]) {
      box(plank, 0x9a6138, rand(-0.125, 0.125), 0.004, sign * 0.7, 0.014, 0.006, r() + 0.2)
      ball(plank, 0x593725, 0, 0.011, sign * 1.17, 0.04, 0.02, 0.04)
    }
  }
  for (let sign of [-1, 1]) {
    const z = sign * 1.44
    box(p, wood, 11.18, -0.13, z, 5.45, 0.27, 0.19)
    for (let i = 0; i <= 3; i++) {
      const x = 8.48 + 1.8 * i
      rod(p, wood, [x, -0.8, z], [x, 0.97, z], 0.14, 0.13, 10, 0.016)
      ball(p, 0xf2c274, x, 0.97, z, 0.136, 0.03, 0.136)
      for (let y of [0.57, 0.64, 0.71]) rod(p, 0xe3b561, [x, y, z], [x, y + 0.065, z], 0.155)
      if (i < 3) box(p, 0xbd7135, x + 0.9, 0.63, z, 1.83, 0.15, 0.14, 0.015)
    }
  }
  const bridge = bake(p, scene)
  bridge.position.z = center
  const boards = paint.clone()
  boards.onBeforeCompile = (shader) => {
    paint.onBeforeCompile(shader)
    receiveFootsteps(shader)
  }
  bridge.children[0].material = boards
}

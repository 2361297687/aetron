import * as T from 'three'
import { group, PI, TAU, sin, cos } from '../art.js'
import { gateRadius } from './gates.js'

// The base lies on the trail. The translucent curtain faces the fixed camera.
export function portal(parent, gate, y) {
  const root = group(parent, gate.x, y + 0.065, gate.z)
  root.rotation.y = PI / 4
  const time = { value: 0 }
  function glow(w, h, fragmentShader, flat = false) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.ShaderMaterial({
        uniforms: { time },
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 st;
        void main(){ st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 st; uniform float time;
      void main(){${fragmentShader}}`,
      }),
    )
    root.add(m)
    if (flat) m.rotation.x = -PI / 2
    else m.position.y = h * 0.5
    return m
  }
  glow(
    4.4,
    4.4,
    `
    vec2 p=st*2.-1.;
    float a=atan(p.y,p.x),r=length(p);
    float halo=exp(-7.*abs(r-.54));
    float rim=1.-smoothstep(.008,.028,abs(r-.588));
    float wave=fract(time*.58);
    float pulse=exp(-80.*abs(r-(.43+.35*wave)))*sin(wave*3.14159);
    float marks=pow(max(0.,cos(12.*a-2.*time)),18.)*exp(-55.*abs(r-.65));
    float core=1.-smoothstep(.13,.6,r);
    vec3 col=mix(vec3(.2,.79,1.),vec3(.96,1.,1.),core+rim+marks);
    gl_FragColor=vec4(col,min(1.,core*.94+halo*.84+rim+pulse+marks));`,
    true,
  )
  const curtain = glow(
    3.85,
    3.65,
    `
    float y=st.y;
    float x=(st.x-.5)*2.;
    float u=x/(.63+.25*y);
    float f=.5+.5*sin(u*72.+time*1.4+sin(u*18.)+y);
    float beam=pow(f,9.)*(.6+.4*cos(time*2.8-y*8.+u*23.));
    float rays=pow(.5+.5*cos(22.*atan(x,y+.12)+time*.65),8.);
    float fog=pow(1.-y,1.6)*(1.-smoothstep(.69,1.04,abs(u)));
    float aura=exp(-y*3.)*(1.-smoothstep(.22,1.,abs(x)));
    float shine=exp(-y*7.)*(1.-smoothstep(.43,.81,abs(x)));
    vec3 col=mix(vec3(.51,.84,1.),vec3(1.),min(1.,shine+beam*.74+rays));
    gl_FragColor=vec4(col,min(1.,fog*(.39+beam*.93)+aura*(.37+rays)+shine));`,
  )
  curtain.renderOrder = 2
  const spark = new T.OctahedronGeometry(0.055)
  const sparks = Array.from({ length: 24 }, (_, j) => {
    const dot = new T.Mesh(
      spark,
      new T.MeshBasicMaterial({
        color: j % 3 ? 0xfff6b5 : 0xffffff,
        transparent: true,
        depthWrite: false,
      }),
    )
    root.add(dot)
    dot.renderOrder = 3
    return dot
  })
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 116
  const c = canvas.getContext('2d')
  c.font = '900 73px "Microsoft YaHei",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.shadowColor = '#1265a6'
  c.shadowBlur = 14
  c.lineWidth = 19
  c.strokeStyle = '#347bc2'
  c.strokeText('传送口', 240, 60)
  c.shadowBlur = 0
  c.lineWidth = 13
  c.strokeStyle = '#fff'
  c.strokeText('传送口', 240, 60)
  c.fillStyle = '#42aeff'
  c.fillText('传送口', 240, 60)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const text = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, depthTest: false }))
  text.scale.set(3.55, 0.86, 1)
  text.renderOrder = 4
  root.add(text)
  return {
    // Pick the visible light column as well as the footprint at its base.
    hit(ray) {
      const p = ray.intersectPlane(
        new T.Plane(new T.Vector3(1, 0, 1).normalize(), -(gate.x + gate.z) * Math.SQRT1_2),
        new T.Vector3(),
      )
      return p && Math.hypot(p.x - gate.x, p.z - gate.z) < gateRadius && p.y >= y && p.y < y + 3.8
    },
    update(t) {
      time.value = t
      text.position.y = 3.16 + 0.069 * sin(t * 2)
      sparks.forEach((dot, j) => {
        const f = (t * (0.28 + 0.044 * (j % 4)) + j * 0.618) % 1
        const a = j * 2.4 + t * 0.34
        const d = (0.42 + (0.64 * (j % 5)) / 4) * (1 + 0.16 * sin(f * TAU))
        dot.position.set(d * sin(a), 0.08 + f * 2.98, d * cos(a))
        dot.scale.set(0.8, 1.3 + 1.04 * sin(a + t), 0.8)
        dot.material.opacity = sin(f * PI)
      })
    },
  }
}

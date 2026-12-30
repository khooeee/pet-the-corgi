import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three'
import { random } from '../math.ts'
import { verge } from './field.ts'

export function flowers() {
  const points: number[] = [],
    colors: number[] = []
  const r = random(42)
  const triangle = (a: Vector3, b: Vector3, c: Vector3, color: Color) => {
    for (const point of [a, b, c]) {
      points.push(point.x, point.y, point.z)
      colors.push(color.r, color.g, color.b)
    }
  }
  const stem = new Color('#849134'),
    heart = new Color('#eca526')
  const palette = ['#fffef0', '#fffaf1', '#ffce41', '#ee5635', '#b6a2e6']
  for (let patch = 0; patch < 310; patch++) {
    const angle = r() * 6.28,
      distance = 1 + r() * 11
    const cx = distance * Math.cos(angle),
      cz = distance * Math.sin(angle)
    const type = Math.floor(r() * palette.length)
    for (let j = 0; j < 13; j++) {
      const x = cx + r() - 0.5,
        z = cz + r() - 0.5
      if (verge(x, z) < 0.54) continue
      const h = 0.135 + r() * 0.175
      const top = new Vector3(x + 0.063 * r(), h, z + 0.055 * r())
      triangle(new Vector3(x - 0.0026, 0, z - 0.0015), new Vector3(x + 0.0026, 0, z + 0.0015), top, stem)
      const bloom = new Color(palette[type]).multiplyScalar(0.72 + r() * 0.6)
      const petals = type < 2 ? 10 : 5,
        radius = (0.012 + r() * 0.018) * (type === 3 ? 1.34 : 1)
      const tilt = r() * 1.2,
        twist = r() * 6.28
      const rim = (a: number, size: number, rise: number) => {
        const b = radius * size
        const v = new Vector3(b * Math.cos(a), b * rise, b * Math.sin(a))
        v.applyAxisAngle(new Vector3(1, 0, 0), tilt)
        v.applyAxisAngle(new Vector3(0, 1, 0), twist)
        return v.add(top)
      }
      const center = rim(0, 1, 0.18).addScaledVector(rim(0, 1, 0).sub(top), -1)
      for (let k = 0; k < petals; k++) {
        const a = (k * Math.PI * 2) / petals
        const w = type < 2 ? 0.22 : 0.7
        const l = rim(a - w, 0.83, 0.13),
          m = rim(a, 1, 0.23),
          b = rim(a + w, 0.83, 0.13)
        triangle(top, l, b, bloom)
        triangle(l, m, b, bloom)
        triangle(center, rim(a, 0.33, 0), rim(a + 6.29 / petals, 0.33, 0), heart)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setAttribute('tint', new Float32BufferAttribute(colors, 3))
  const time = { value: 0 }
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { time },
      side: DoubleSide,
      vertexShader: `
      attribute vec3 tint;
      uniform float time;
      varying vec3 shade;
      void main(){
        vec3 p=position;
        float wave=sin(p.z*2.7+p.x*2.2-time*2.7)+.48*sin(p.z*12.-time*3.5);
        p.x+=wave*p.y*.11;
        shade=mix(tint,vec3(.68,.56,.25),smoothstep(7.,16.,length(p.xz)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 shade;
      void main(){
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  return { mesh, time }
}

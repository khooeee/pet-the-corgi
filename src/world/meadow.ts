import {
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { random } from '../math.ts'
import { field } from './field.ts'
import { flowers } from './flowers.ts'
import { sky } from './sky.ts'

function butterfly(i: number) {
  const node = new Group()
  const shape = new SphereGeometry(1, 9, 6)
  const color = new MeshBasicMaterial({ color: i % 2 ? '#ffe5a2' : '#ee9a36' })
  const wings = [-1, 1].map((s) => {
    const wing = new Group()
    for (const j of [-1, 1]) {
      const lobe = new Mesh(shape, color)
      lobe.scale.set(0.025 + j * 0.006, 0.002, 0.016)
      lobe.position.set(s * (0.023 + j * 0.006), 0, 0.014 * j)
      wing.add(lobe)
    }
    node.add(wing)
    return wing
  })
  return {
    node,
    flutter(t: number) {
      const a = i * 1.72 + t * 0.29,
        d = 3.6 + Math.cos(i + t * 0.77) * 1.1 + i * 0.57
      node.position.set(
        Math.sin(a) * d,
        0.38 + 0.15 * Math.sin(5 * a) + 0.043 * Math.cos(13 * t),
        -Math.cos(a) * d,
      )
      node.rotation.y = Math.PI / 2 - a
      wings[0].rotation.z = -0.46 - 0.84 * Math.sin(44 * t + i)
      wings[1].rotation.z = -wings[0].rotation.z
    },
  }
}

function pollen(scene: Scene) {
  const randomFloat = random(19),
    dust: number[] = []
  for (let i = 0; i < 650; i++) dust.push(randomFloat() * 22 - 11, randomFloat() * 2, randomFloat() * 22 - 11)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(dust, 3))
  const time = { value: 0 }
  const motes = new Points(
    geo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time },
      vertexShader: `
      uniform float time;
      varying float fade;
      void main(){
        vec3 p=position+vec3(sin(position.z+time*.43),.22*cos(position.x+time),0.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(10./gl_Position.w,1.,6.);
        fade=(.35+.34*sin(time*1.6+p.x*4.))*(1.-smoothstep(1.,7.,gl_Position.w));
      }`,
      fragmentShader: `
      varying float fade;
      void main(){
        gl_FragColor=vec4(1.,.94,.71,fade*(1.-smoothstep(0.,.5,length(gl_PointCoord-.5))));
      }`,
    }),
  )
  scene.add(motes)
  return time
}

export async function meadow(scene: Scene, url: string, small: boolean) {
  const globe = await sky(url)
  const sun = new DirectionalLight('#ffe5bd', 2.2)
  sun.position.set(0.78, 0.65, -0.56)
  const fill = new DirectionalLight('#fff8ec', 1.36)
  fill.position.set(0.28, 0.74, 1)
  scene.add(globe, sun, fill, new HemisphereLight('#fffcff', '#ffd9b7', 1.96))
  const breeze = field(scene, small)
  const blossom = flowers()
  scene.add(blossom.mesh)
  const dust = pollen(scene)
  const visitors = Array.from({ length: 6 }, (_, i) => butterfly(i))
  for (const b of visitors) scene.add(b.node)
  return (camera: PerspectiveCamera, t: number, pack: Parameters<typeof breeze>[1]) => {
    globe.position.copy(camera.position)
    dust.value = blossom.time.value = t
    for (const b of visitors) b.flutter(t)
    breeze(t, pack)
  }
}

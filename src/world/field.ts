import {
  BufferGeometry,
  DoubleSide,
  BufferAttribute,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector4,
} from 'three'
import { random, clamp } from '../math.ts'

export function verge(x: number, z: number) {
  const path = 0.64 * Math.sin((z + 1.36) * 0.63) + 0.29 * Math.sin((z + 1.36) * 1.24)
  const distance = Math.abs(x - path) + 0.09 * Math.sin(x * 18 + z * 9) + 0.12 * Math.cos(z * 5 - x * 6)
  return clamp((distance - 0.4) * 1.55)
}

const shadows = `
  uniform vec4 dogs[4];
  float shadow(vec3 p) {
    float light=1.;
    for (int i=0;i<4;i++){
      vec4 dog=dogs[i];
      vec2 delta=p.xz-dog.xy;
      vec2 local=mat2(dog.w,dog.z,-dog.z,dog.w)*delta;
      vec2 d=vec2(local.x*5.,max(0.,abs(local.y)-.21)*4.2);
      float contact=1.-smoothstep(.06,1.34,dot(d,d));
      vec2 offset=delta+vec2(.24,-.165);
      float shade=1.-smoothstep(.05,.34,dot(offset,offset));
      light*=1.-.55*contact-.31*shade;
    }
    return light;
  }
`

function grass(count: number) {
  const r = random(17)
  const points = new Float32Array(count * 9),
    colors = new Float32Array(count * 9),
    lean = new Float32Array(count * 3)
  let tip = 0
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2,
      distance = 14 * Math.pow(r(), 0.65)
    const x = distance * Math.cos(a),
      z = distance * Math.sin(a)
    const edge = verge(x, z)
    if (edge < 0.1 && r() > 0.16) continue
    const patch = Math.sin(4 * x + Math.cos(2 * z)) * Math.cos(z * 3.6 - x)
    const h = (0.042 + 0.158 * edge) * (0.37 + 0.68 * r() + patch * 0.18)
    const b = r() * 6.28,
      width = 0.003 + r() * 0.006
    const dx = width * Math.cos(b),
      dz = width * Math.sin(b)
    const bend = (r() - 0.39) * h * 0.81,
      tilt = (r() - 0.5) * h * 0.7
    const gold = clamp(0.1 + 0.2 * patch + 0.17 * Math.cos(z * 2.4) + r() ** 3)
    const tone = 0.66 + r() * 0.7
    const blade = (px: number, py: number, pz: number, k: number) => {
      points[3 * tip] = px
      points[3 * tip + 1] = py
      points[3 * tip + 2] = pz
      colors[3 * tip] = (0.23 + 0.43 * gold) * tone * k
      colors[3 * tip + 1] = (0.31 + 0.29 * gold) * tone * k
      colors[3 * tip + 2] = (0.047 + 0.11 * gold) * tone * k
      lean[tip++] = py / h
    }
    blade(x - dx, -0.002, z - dz, 0.36)
    blade(x + dx, -0.002, z + dz, 0.36)
    blade(x + bend, h, z + tilt, 1.46)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('tint', new BufferAttribute(colors, 3))
  geometry.setAttribute('lean', new BufferAttribute(lean, 1))
  geometry.setDrawRange(0, tip)
  return geometry
}

export function field(scene: Scene, small: boolean) {
  const dogs = Array.from({ length: 4 }, () => new Vector4())
  const uniforms = { time: { value: 0 }, dogs: { value: dogs } }
  const ground = new Mesh(
    new PlaneGeometry(56, 56).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 p;
      void main(){
        p = position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      ${shadows}
      float hash(vec2 p){
        vec3 q=fract(p.xyx*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 x){
        vec2 a=floor(x), b=fract(x);
        b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
                   mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec2 v=p.xz;
        float d=length(v);
        float grass=noise(v*2.)*.43+noise(v*10.)*.27+noise(v*72.)*.2+noise(v*240.)*.1;
        float path=abs(v.x-.64*sin((v.y+1.36)*.63)-.29*sin((v.y+1.36)*1.24));
        float border=smoothstep(.18,.94,path+.58*(grass-.5));
        vec3 dirt=mix(vec3(.26,.158,.067),vec3(.67,.48,.23),grass);
        vec3 green=mix(vec3(.074,.104,.017),vec3(.41,.419,.078),grass);
        vec3 base=mix(dirt,green,border);
        base*=.58+.82*grass;
        base=mix(base,vec3(.55,.52,.135),smoothstep(6.,19.,d));
        gl_FragColor=vec4(base*shadow(p),1.-smoothstep(11.,21.,d));
        #include <colorspace_fragment>
      }`,
    }),
  )
  ground.renderOrder = -20
  scene.add(ground)
  scene.add(
    new Mesh(
      grass(small ? 97000 : 192000),
      new ShaderMaterial({
        side: DoubleSide,
        uniforms,
        vertexShader: `
      attribute vec3 tint;
      attribute float lean;
      uniform float time;
      varying vec3 colorField;
      ${shadows}
      void main(){
        vec3 p=position;
        float wave=sin(p.z*2.7+p.x*2.2-time*2.7)+.48*sin(p.z*12.-time*3.5);
        p.x+=wave*lean*p.y*.19;
        p.z+=cos(p.x*7.+time)*p.y*lean*.15;
        colorField=tint*(1.+.073*wave)*shadow(position);
        colorField=mix(colorField,vec3(.52,.485,.126),smoothstep(6.,15.,length(p.xz)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
        fragmentShader: `
      varying vec3 colorField;
      void main(){
        gl_FragColor=vec4(colorField,1.);
        #include <colorspace_fragment>
      }`,
      }),
    ),
  )
  return (t: number, pack: { x: number; z: number; yaw: number }[]) => {
    uniforms.time.value = t
    pack.forEach(({ x, z, yaw }, i) => dogs[i].set(x, z, Math.sin(yaw), Math.cos(yaw)))
  }
}

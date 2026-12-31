import { BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three'
import { clamp } from '../math.ts'
import { detail, oval } from './details.ts'
import { profile, surface } from './surface.ts'

// The corners rise and the dark interior follows the jaw as it opens.
const relaxed = profile([
  [0.058, 0, -0.049, -0.049],
  [0.082, 0.059, -0.072, -0.058],
  [0.103, 0.055, -0.08, -0.067],
  [0.132, 0.044, -0.088, -0.077],
  [0.166, 0.037, -0.096, -0.077],
  [0.187, 0.035, -0.098, -0.073],
  [0.194, 0.024, -0.092, -0.073],
  [0.197, 0, -0.082, -0.082],
])
const open = profile([
  [0.058, 0, -0.049, -0.049],
  [0.082, 0.069, -0.057, -0.038],
  [0.103, 0.065, -0.074, -0.044],
  [0.132, 0.051, -0.102, -0.058],
  [0.166, 0.039, -0.128, -0.072],
  [0.183, 0.032, -0.125, -0.074],
  [0.192, 0.019, -0.106, -0.073],
  [0.195, 0, -0.089, -0.089],
])

// Keep the corners nearly level when the top lip draws back.
const snarl = profile([
  [0.058, 0, -0.049, -0.049],
  [0.082, 0.059, -0.072, -0.058],
  [0.103, 0.055, -0.081, -0.06],
  [0.132, 0.045, -0.088, -0.067],
  [0.166, 0.039, -0.095, -0.065],
  [0.187, 0.034, -0.095, -0.064],
  [0.194, 0.023, -0.09, -0.065],
  [0.198, 0, -0.079, -0.079],
])

const shape = profile([
  [0, 0, 0, 0],
  [0.021, 0.021, -0.006, 0.006],
  [0.04, 0.028, -0.008, 0.008],
  [0.064, 0.029, -0.007, 0.007],
  [0.081, 0.028, -0.006, 0.006],
  [0.093, 0.026, -0.005, 0.005],
  [0.104, 0.021, -0.004, 0.004],
  [0.111, 0.013, -0.0028, 0.0028],
  [0.114, 0, 0, 0],
])

// Feed the tip forward along the jaw, then bend it over the lower lip.
function tongueAt(length: number, base: number) {
  return surface((a, t) => {
    const p = shape(a, t)
    const d = p.z * length
    const angle = (Math.PI / 2) * clamp((d - 0.035) / 0.043)
    const groove = 0.002 * Math.exp(-((p.x / 0.003) ** 2)) * clamp(p.y * 180)
    const radius = 0.028 + p.y - groove
    p.x -= 0.003 * t * t
    p.y = base - 0.028 + radius * Math.cos(angle) - Math.max(0, d - 0.078)
    p.z = 0.145 + Math.min(0.035, d) + radius * Math.sin(angle)
    return p
  })
}

function blend(from: BufferGeometry, ...targets: BufferGeometry[]) {
  from.morphAttributes.position = targets.map((g) => g.attributes.position)
  from.morphAttributes.normal = targets.map((g) => g.attributes.normal)
  return from
}

function upperTeeth(parent: Group) {
  const teeth = new Group()
  teeth.visible = false
  parent.add(teeth)
  const canine = surface(profile([
    [0, 0, 0, 0],
    [0.005, 0.005, -0.006, 0.006],
    [0.012, 0.0039, -0.005, 0.004],
    [0.019, 0.0017, -0.004, 0.001],
    [0.022, 0, -0.003, -0.003],
  ]), 16, 12)
  for (const s of [-1, 1]) {
    const tooth = detail(teeth, canine, '#d9c9b3')
    tooth.position.set(s * 0.026, -0.066, 0.19)
    tooth.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      oval(teeth, '#c8baa9', s * (0.0035 + 0.007 * i), -0.069, 0.197 - 0.001 * i * i, 0.0036, 0.004, 0.003)
    }
  }
  return teeth
}

export function smile(parent: Group, upper: Group) {
  const teeth = upperTeeth(parent)
  const lips = detail(parent, blend(surface(relaxed), surface(open), surface(snarl)), '#25191a')
  const geometry = blend(tongueAt(0.27, -0.085), tongueAt(0.5, -0.092), tongueAt(1, -0.094))
  const { position } = geometry.attributes
  const colors = new BufferAttribute(new Float32Array(position.count * 3), 3)
  const shade = new Color('#63263e'),
    pink = new Color('#ed8eaa'),
    color = new Color()
  for (let i = 0; i < position.count; i++) {
    const y = geometry.morphAttributes.position![1].getY(i)
    color.copy(shade).lerp(pink, 0.1 + 0.9 * clamp((-y - 0.089) * 27))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  geometry.setAttribute('color', colors)
  const tongue = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.53 }))
  parent.add(tongue)
  tongue.visible = false
  function expression(amount: number, breath: number, growl: number) {
    lips.morphTargetInfluences![0] = amount
    lips.morphTargetInfluences![1] = growl
    upper.position.set(0, 0.007 * growl, -0.003 * growl)
    teeth.visible = growl > 0
    teeth.position.y = 0.024 * (1 - growl)
    // Open the jaw first, then let the tip drop and move with each breath.
    const reach = clamp((amount - 0.16) / 0.4)
    const drop = clamp((amount - 0.56) / 0.44)
    tongue.visible = reach > 0
    tongue.morphTargetInfluences![0] = reach - drop
    tongue.morphTargetInfluences![1] = drop
    tongue.position.y = -0.003 * breath * drop
  }
  return { tongue, teeth, expression }
}

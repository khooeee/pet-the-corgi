import { Group, ShaderMaterial, Vector3 } from 'three'
import { clamp } from '../math.ts'
import { profile, type Shape } from './surface.ts'
import { pelt } from './pelt.ts'
import type { fluffy } from './fluffy.ts'
import { face } from './face.ts'
import type { Brush } from './groom.ts'

const skull = profile(
  [
    [-0.132, 0, -0.03, -0.03],
    [-0.105, 0.086, -0.09, 0.062],
    [-0.062, 0.124, -0.113, 0.1],
    [-0.01, 0.134, -0.118, 0.115],
    [0.03, 0.131, -0.106, 0.11],
    [0.063, 0.117, -0.085, 0.094],
    [0.086, 0.097, -0.061, 0.076],
    [0.101, 0.075, -0.056, 0.055],
    [0.114, 0.047, -0.044, 0.028],
    [0.12, 0, -0.012, -0.012],
  ],
  (p) => {
    // Full cheeks, a shallow eye socket and a slight ridge above the eye.
    p.x *= 1 + 0.034 * Math.exp(-((p.y + 0.04) ** 2) / 0.0014)
    const eye = (Math.abs(p.x) - 0.061) ** 2 + (p.y - 0.018) ** 2
    if (p.z > 0.06) p.z -= 0.006 * Math.exp(-eye / 0.00048)
  },
)
const faceBrush: Brush = ({ x, y, z }, n, h, c) => {
  const side = Math.abs(x)
  const bib = -0.083 + side * 0.39 + Math.max(0, z) * 0.16
  const blaze = 0.01 + 0.026 * Math.exp(-((y + 0.036) ** 2) / 0.0028) + 0.004 * Math.sin(67 * y)
  const mask = Math.max(bib - y, z > 0.05 || y > 0.08 ? blaze - side : -1)
  const brow = Math.exp(-((side - 0.071) ** 2 / 0.00057 + (y - 0.054) ** 2 / 0.00014))
  const white = clamp(
    0.5 + mask * 155 + 0.21 * Math.sin(x * 420 + y * 160) + 0.13 * Math.sin(x * 330 - z * 311),
  )
  c.set(Math.max(white, z > 0.047 ? brow * 0.49 : 0), clamp(0.6 - z * 7 + y * 2.2), 0)
  const ruff = clamp((side - 0.082) * 22) * clamp((0.05 - y) * 9)
  h.set(x * 5, Math.tanh((y + 0.007) * 24) * 0.82 - 0.16, -0.9).setLength(
    0.007 + ruff * 0.023 + clamp(-z * 8) * 0.012,
  )
}

function earShape(s: number): Shape {
  return (a, t) => {
    const width = 0.057 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.69)), 0.47) * (1.12 - 0.48 * t)
    const u = Math.cos(a),
      v = -Math.sin(a)
    const bowl = v > 0 ? v ** 4 * 0.039 * Math.sin(Math.PI * t) : 0
    return new Vector3(s * 0.069 * t + u * width, 0.163 * t, width * v * 0.54 - bowl - 0.019 * t)
  }
}
const lobes = [earShape(-1), earShape(1)]
const earBrush: Brush = ({ x, y, z }, n, h, c) => {
  const t = y / 0.163
  const hollow = clamp((n.z - 0.07) * 2.3) * clamp((t - 0.105) * 10) * clamp((0.89 - t) * 12)
  const inner = clamp((n.z - 0.25) * 1.6) * clamp((t - 0.28) * 6)
  c.set(clamp(hollow * 1.48), 0.68, inner * hollow * 0.95)
  h.set(x * 4, 0.94, -0.2).setLength(0.007 + 0.016 * hollow * clamp(1 - t * 1.5))
}

export function head(parent: Group, coat: ShaderMaterial, fringe?: typeof fluffy) {
  const node = new Group()
  parent.add(node)
  pelt(node, coat, skull, faceBrush, 'head', 289000, fringe?.cheeks)
  const ears = lobes.map((shape, i) => {
    const ear = new Group()
    const s = 2 * i - 1
    ear.position.set(0.076 * s, 0.046, -0.019)
    ear.rotation.y = s * 0.25
    if (fringe) ear.scale.set(1.08, 0.92, 1)
    node.add(ear)
    pelt(ear, coat, shape, earBrush, 'ear', 185000, fringe?.ears)
    return ear
  })
  return { node, ears, ...face(node, coat) }
}

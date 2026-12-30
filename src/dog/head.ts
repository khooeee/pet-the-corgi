import { Group, Vector3 } from 'three'
import { profile, type Shape } from './surface.ts'
import { pelt } from './pelt.ts'
import { fluffy } from './fluffy.ts'
import { face } from './face.ts'
import type { Coat } from './coat.ts'

const skull = profile(
  [
    [-0.135, 0, -0.021, -0.021],
    [-0.106, 0.079, -0.093, 0.071],
    [-0.066, 0.111, -0.121, 0.107],
    [-0.02, 0.122, -0.127, 0.12],
    [0.021, 0.119, -0.115, 0.118],
    [0.056, 0.108, -0.095, 0.098],
    [0.082, 0.094, -0.079, 0.08],
    [0.102, 0.071, -0.064, 0.063],
    [0.116, 0.041, -0.052, 0.033],
    [0.123, 0, -0.016, -0.016],
  ],
  (p) => {
    const eye = (Math.abs(p.x) - 0.054) ** 2 + (p.y - 0.03) ** 2
    if (p.z > 0.06) p.z -= 0.009 * Math.exp(-eye / 0.00054)
    p.x *= 0.935 - 0.07 * Math.exp(-((p.y + 0.055) ** 2) / 0.002)
  },
)

// Round-tipped ears with a rolled outer rim and a recessed, fur-lined bowl.
function earShape(side: number): Shape {
  return (a, t) => {
    const w = 0.057 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.83)), 0.46) * (1.1 - 0.39 * t)
    const u = Math.cos(a),
      v = -Math.sin(a)
    const hollow = v > 0 ? v ** 3.1 * 0.034 * Math.sin(Math.PI * t) : 0
    return new Vector3(
      side * (0.079 * t + 0.008 * Math.sin(t * Math.PI)) + u * w,
      0.163 * t,
      w * v * 0.67 - hollow - 0.01 * t,
    )
  }
}
const lobes = [earShape(-1), earShape(1)]

export function head(parent: Group, coat: Coat) {
  const node = new Group()
  parent.add(node)
  pelt(node, coat, skull, fluffy.cheeks, 'head', 264000)
  const ears = lobes.map((shape, i) => {
    const ear = new Group()
    const s = 2 * i - 1
    ear.position.set(0.075 * s, 0.053, -0.021)
    ear.rotation.y = s * 0.32
    node.add(ear)
    pelt(ear, coat, shape, fluffy.ears, 'ear', 155000)
    return ear
  })
  return { node, ears, ...face(node, coat) }
}

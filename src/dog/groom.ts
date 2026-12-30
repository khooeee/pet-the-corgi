import { BufferAttribute, BufferGeometry, Vector3, Triangle, Mesh } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { random } from '../math.ts'

export type Brush = (p: Vector3, normal: Vector3, hair: Vector3, markings: Vector3) => void

// Generate tapered guard hairs with a local comb direction, noise and darker roots.
// The three channels store white, saddle and pink weights for every coat.
export function groom(skin: BufferGeometry, brush: Brush, density: number, feather?: Brush) {
  const rand = random(feather ? 8291 : 53291)
  const sampler = new MeshSurfaceSampler(new Mesh(skin)).build()
  Object.assign(sampler, { randomFunction: rand })
  const p = new Vector3(),
    n = new Vector3(),
    hair = new Vector3(),
    weights = new Vector3()
  const vertices = skin.getAttribute('position'),
    tri = new Triangle()
  let area = 0
  const index = skin.index!
  for (let i = 0; i < index.count; i += 3) {
    tri.setFromAttributeAndIndices(vertices, index.getX(i), index.getX(i + 1), index.getX(i + 2))
    area += tri.getArea()
  }
  if (!feather) {
    const coat = new Float32Array(vertices.count * 4)
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i)
      n.fromBufferAttribute(skin.getAttribute('normal'), i)
      brush(p, n, hair, weights)
      coat.set([weights.x, weights.y, weights.z, 0.8 + rand() * 0.1], i * 4)
    }
    skin.setAttribute('coat', new BufferAttribute(coat, 4))
  }
  const count = Math.ceil(area * density)
  const positions = new Float32Array(count * 9),
    normals = new Float32Array(count * 9)
  const colors = new Float32Array(count * 12),
    tips = new Float32Array(count * 3)
  const spread = new Vector3(),
    side = new Vector3()
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n)
    brush(p, n, hair, weights)
    feather?.(p, n, hair, weights)
    const length = hair.length()
    hair.addScaledVector(n, -hair.dot(n))
    hair.setLength(length)
    const noise = () => rand() - 0.5
    spread.set(noise(), noise(), noise()).multiplyScalar(length * (feather ? 0.21 : 0.33))
    hair
      .add(spread)
      .addScaledVector(n, length * ((feather ? 0.37 : 0.18) + rand() * 0.45))
      .multiplyScalar(0.58 + rand() * 0.75)
    side
      .crossVectors(n, hair)
      .normalize()
      .multiplyScalar((feather ? 0.00058 : 0.00038) + rand() * 0.0006)
    p.addScaledVector(n, -0.0004)
    const shade = 0.8 + rand() * 0.4
    for (let j = 0; j < 3; j++) {
      const k = 3 * i + j,
        tip = j === 2
      const d = tip ? hair : side,
        sign = j === 1 ? -1 : 1
      positions[k * 3] = p.x + sign * d.x
      positions[k * 3 + 1] = p.y + sign * d.y
      positions[k * 3 + 2] = p.z + sign * d.z
      n.toArray(normals, k * 3)
      weights.toArray(colors, k * 4)
      colors[4 * k + 3] = shade * (tip ? 1.2 : 0.84)
      tips[k] = tip ? 1 : 0
    }
  }
  const fur = new BufferGeometry()
  fur.setAttribute('position', new BufferAttribute(positions, 3))
  fur.setAttribute('normal', new BufferAttribute(normals, 3))
  fur.setAttribute('coat', new BufferAttribute(colors, 4))
  fur.setAttribute('tip', new BufferAttribute(tips, 1))
  return fur
}

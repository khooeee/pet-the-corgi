import { BufferAttribute, BufferGeometry, Vector3, Vector4, Mesh } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { random } from '../math.ts'

// Each brush sets the direction and length of the hair, and its white,
// deep fawn, inner-ear and shading weights.
export type Brush = (p: Vector3, normal: Vector3, hair: Vector3, markings: Vector4) => void

export function groom(skin: BufferGeometry, brush: Brush, density: number) {
  const rand = random(53291)
  const sampler = new MeshSurfaceSampler(new Mesh(skin)).build()
  Object.assign(sampler, { randomFunction: rand })
  const p = new Vector3(),
    n = new Vector3(),
    hair = new Vector3(),
    weights = new Vector4()
  const vertices = skin.getAttribute('position')
  const coat = new Float32Array(vertices.count * 4)
  const touch = new BufferGeometry()
  const outline = vertices.clone()
  touch.setIndex(skin.index)
  touch.setAttribute('position', outline)
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i)
    n.fromBufferAttribute(skin.getAttribute('normal'), i)
    brush(p, n, hair, weights)
    weights.toArray(coat, 4 * i)
    coat[4 * i + 3] *= 0.89
    p.addScaledVector(n, hair.length() * 0.34)
    outline.setXYZ(i, p.x, p.y, p.z)
  }
  skin.setAttribute('coat', new BufferAttribute(coat, 4))

  // The sampler's cumulative triangle areas end at the total surface area.
  const count = Math.ceil(sampler.distribution!.at(-1)! * density)
  const positions = new Float32Array(count * 18),
    normals = new Int16Array(count * 18)
  const shades = new Float32Array(count * 24),
    fiber = new Float32Array(count * 18)
  const indices = new Uint32Array(count * 12)
  const side = new Vector3(),
    point = new Vector3()
  const noise = () => rand() - 0.5
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n)
    brush(p, n, hair, weights)
    const length = hair.length() * (0.78 + rand() * 0.41)
    hair.addScaledVector(n, -hair.dot(n)).setLength(length)
    hair.x += noise() * length * 0.17
    hair.y += noise() * length * 0.17
    hair.z += noise() * length * 0.17
    const lift = length * (0.3 + rand() * 0.21)
    const shade = 0.89 + rand() * 0.2
    side
      .crossVectors(n, hair)
      .normalize()
      .multiplyScalar((0.0011 + rand() * 0.00085) * Math.min(1, 0.45 + length * 24))
    // Tapered ribbons bow out at the middle, then settle back against the coat.
    // The two sides share a smooth opacity falloff across the width and at the end.
    for (let j = 0; j < 6; j++) {
      const k = i * 6 + j,
        across = j % 2 === 0 ? -1 : 1
      const t = Math.floor(j / 2) * 0.5
      point
        .copy(p)
        .addScaledVector(hair, t)
        .addScaledVector(n, lift * t * (3.1 - 2.55 * t) - 0.00045)
        .addScaledVector(side, across * (1 - 0.65 * t))
      point.toArray(positions, k * 3)
      normals[3 * k] = n.x * 32767
      normals[3 * k + 1] = n.y * 32767
      normals[3 * k + 2] = n.z * 32767
      weights.toArray(shades, k * 4)
      shades[k * 4 + 3] *= shade * (0.92 + 0.19 * t)
      fiber[3 * k] = across
      fiber[3 * k + 1] = t
      fiber[3 * k + 2] = length
    }
    const a = 6 * i
    indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 3, a + 4, a + 3, a + 5, a + 4], i * 12)
  }
  const fur = new BufferGeometry()
  fur.setIndex(new BufferAttribute(indices, 1))
  fur.setAttribute('position', new BufferAttribute(positions, 3))
  fur.setAttribute('normal', new BufferAttribute(normals, 3, true))
  fur.setAttribute('coat', new BufferAttribute(shades, 4))
  fur.setAttribute('fiber', new BufferAttribute(fiber, 3))
  return { skin, fur, touch }
}

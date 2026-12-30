import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

// Closed rings running from the back to the front of the animal.
type Ring = [z: number, halfWidth: number, bottom: number, top: number]
export type Shape = (angle: number, t: number) => Vector3

export function profile(rows: Ring[], form?: (p: Vector3, a: number) => void): Shape {
  return (a, t) => {
    const s = t * (rows.length - 1)
    const i = Math.min(rows.length - 2, Math.floor(s))
    const f = s - i
    const blend = (k: number) => {
      const b = rows[i][k],
        c = rows[i + 1][k]
      const l = (c - rows[Math.max(0, i - 1)][k]) / 2
      const r = (rows[Math.min(rows.length - 1, i + 2)][k] - b) / 2
      return b + f * (l + f * (3 * (c - b) - 2 * l - r + f * (2 * (b - c) + l + r)))
    }
    const lo = blend(2),
      hi = blend(3)
    const p = new Vector3(Math.cos(a) * blend(1), lo + (hi - lo) * (0.5 + 0.5 * Math.sin(a)), blend(0))
    form?.(p, a)
    return p
  }
}

export function surface(shape: Shape, segments = 56, steps = 40) {
  const positions: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j < segments; j++) {
      const p = shape((j * Math.PI * 2) / segments, i / steps)
      positions.push(p.x, p.y, p.z)
      if (i === steps) continue
      const a = i * segments + j,
        b = i * segments + ((j + 1) % segments)
      indices.push(a, b, a + segments, b, b + segments, a + segments)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

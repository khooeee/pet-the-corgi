import { Float32BufferAttribute, SphereGeometry } from 'three'
import { clamp } from '../math.ts'

// Start and end columns in percent of meadow.jpg. Keep the cottage and the
// sunset in the front view. Join the other views in open stretches of hedgerow.
const views = [
  [1, 99],
  [80, 22],
  [28, 79],
  [67, 26],
]
const widths = views.map(([from, to]) => Math.abs(to - from))
const circumference = widths.reduce((total, w) => total + w)

export function horizon() {
  // One column per percent keeps the horizontal scale constant all the way
  // around. SphereGeometry runs from right to left when seen from inside.
  const radians = (2 * Math.PI) / circumference
  const start = 1.5 * Math.PI + (widths[0] * radians) / 2
  const geometry = new SphereGeometry(55, circumference, 32, start)
  // Alternate texture coordinates so each view continues at full speed
  // through its overlap with the next, including the last-to-first join.
  const overlap = 6
  const columns = Array.from({ length: circumference }, () => [0, 0, -overlap])
  let offset = 0
  for (const [i, [from, to]] of views.entries()) {
    const direction = Math.sign(to - from)
    for (let x = -overlap; x <= widths[i] + overlap; x++) {
      const column = columns[(offset + x + circumference) % circumference]
      column[i % 2] = (from + direction * x) / 100
      if (i % 2) column[2] = clamp(Math.min(x, widths[i] - x), -overlap, overlap)
    }
    offset += widths[i]
  }
  const samples = new Float32Array(geometry.attributes.position.count * 3)
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const column = circumference - (i % (circumference + 1))
    samples.set(columns[column % circumference], i * 3)
  }
  geometry.setAttribute('horizon', new Float32BufferAttribute(samples, 3))
  return { geometry, scale: 3 / (100 * radians), overlap }
}

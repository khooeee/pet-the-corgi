import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { horizon } from '../src/world/horizon.ts'

test('the 3:1 panorama keeps its scale through every heading and closes seamlessly', () => {
  const { geometry, scale, overlap } = horizon()
  const { widthSegments, heightSegments } = geometry.parameters
  const { position, horizon: strip } = geometry.attributes
  const row = (heightSegments / 2) * (widthSegments + 1)
  const direction = (i: number) => new Vector3().fromBufferAttribute(position, row + i)
  const sample = (i: number) => new Vector3().fromBufferAttribute(strip, row + i)
  assert.deepEqual(sample(0), sample(widthSegments))
  for (let i = 0; i < widthSegments; i++) {
    const angle = direction(i).angleTo(direction(i + 1))
    const a = sample(i),
      b = sample(i + 1)
    const blend = (a.z + b.z) / 2
    // Every visible layer must advance by the same number of pixels per
    // radian as the vertical projection, including both sides of each join.
    for (const channel of ['x', 'y'] as const) {
      if (channel === 'x' ? blend === overlap : blend === -overlap) continue
      const horizontal = (Math.abs(a[channel] - b[channel]) * 3) / angle
      assert.ok(Math.abs(horizontal / scale - 1) < 0.001)
    }
  }
})

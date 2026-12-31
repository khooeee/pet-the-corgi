import { type Object3D, Vector3, Vector4 } from 'three'

const lifetime = 0.8

// Keep a short trail so the previous tuft can settle as the hand moves on.
export class Ruffles {
  private spots = Array.from({ length: 4 }, () => ({
    node: undefined as Object3D | undefined,
    local: new Vector3(),
    start: -Infinity,
  }))
  private current = this.spots.length - 1
  private world = new Vector3()
  readonly centers = this.spots.map(() => new Vector4(0, 0, 0, 1))
  readonly sweeps = this.spots.map(() => new Vector3())

  touch(node: Object3D, point: Vector3, time: number, sweep?: Vector3) {
    // Each tap gets its own wave. Sample continuous motion at most five times a second.
    if (!sweep || time - this.spots[this.current].start >= lifetime / this.spots.length) {
      this.current = (this.current + 1) % this.spots.length
      this.spots[this.current].start = time
      this.sweeps[this.current].set(0, 0, 0)
    }
    const spot = this.spots[this.current]
    spot.node = node
    node.worldToLocal(spot.local.copy(point))
    if (sweep) this.sweeps[this.current].lerp(sweep, 0.5)
  }

  update(time: number) {
    for (let i = 0; i < this.spots.length; i++) {
      const spot = this.spots[i]
      if (!spot.node) continue
      const age = (time - spot.start) / lifetime
      if (age >= 1) {
        this.centers[i].w = 1
        spot.node = undefined
        continue
      }
      // The cheek, ear or paw may have moved since the click.
      const p = spot.node.localToWorld(this.world.copy(spot.local))
      this.centers[i].set(p.x, p.y, p.z, age)
    }
  }
}

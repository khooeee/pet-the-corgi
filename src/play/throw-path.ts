import { Raycaster, Vector3, type Camera, type Vector2 } from 'three'
import { clamp } from '../math.ts'
import type { Walker } from './biscuit.ts'

const gravity = 9.81
const shortest = 2.2
const longest = 7.2

// The preview, the flying ball and the chase all use this same throw.
export class ThrowPath {
  private ray = new Raycaster()
  private up = new Vector3()
  private ahead = 0
  side = 0
  nearEdge = false
  readonly start = new Vector3()
  readonly landing = new Vector3()
  readonly radius = 0.049

  get range() {
    return Math.hypot(this.ahead, this.side)
  }

  get flight() {
    return 0.37 + 0.062 * this.range
  }

  get duration() {
    return this.flight * 1.7
  }

  prepare(player: Walker) {
    this.ahead = 4.5
    this.side = -0.6
    this.nearEdge = false
    this.moveWith(player)
  }

  // Carry the ball and the selected throw together when walking or turning.
  moveWith({ x, z, yaw }: Walker) {
    const right = Math.cos(yaw), forward = Math.sin(yaw)
    // Hold the ball centrally so Biscuit can watch it from either side.
    this.start.set(x + 0.68 * forward, 0.51, z - 0.68 * right)
    this.landing.set(x + this.ahead * forward + this.side * right, this.radius, z - this.ahead * right + this.side * forward)
  }

  aim(camera: Camera, cursor: Vector2, player: Walker) {
    // Allow extra room for a wide skid on narrow screens.
    this.nearEdge = Math.abs(cursor.x) + 0.13 * camera.projectionMatrix.elements[0] > 0.68
    this.ray.setFromCamera(cursor, camera)
    const { origin, direction } = this.ray.ray
    // Cut the grass with the vertical plane through this column of pixels.
    // Clamping along that line keeps the marker under the cursor horizontally.
    const up = this.up.setFromMatrixColumn(camera.matrixWorld, 1)
    const ox = origin.x - up.x * origin.y / up.y
    const oz = origin.z - up.z * origin.y / up.y
    const dx = ox - player.x, dz = oz - player.z
    const vx = direction.x - up.x * direction.y / up.y
    const vz = direction.z - up.z * direction.y / up.y
    const length = Math.hypot(vx, vz)
    const x = vx / length, z = vz / length
    const along = dx * x + dz * z
    const across = dx * z - dz * x
    const limit = (radius: number) => Math.sqrt(Math.max(0, radius * radius - across * across)) - along
    const grass = direction.y < 0 ? -origin.y * length / direction.y : Infinity
    const d = clamp(grass, limit(shortest), limit(longest))
    const fx = Math.sin(player.yaw), fz = -Math.cos(player.yaw)
    this.ahead = (dx + x * d) * fx + (dz + z * d) * fz
    this.side = (dz + z * d) * fx - (dx + x * d) * fz
    this.moveWith(player)
  }

  sample(time: number, point: Vector3) {
    const flight = this.flight
    if (time >= this.duration) {
      point.copy(this.landing)
      return 1
    }
    // A ballistic lob followed by two progressively shorter, lower bounces.
    const t = time / flight
    const first = clamp(t)
    const second = clamp((t - 1) / 0.48)
    const third = clamp((t - 1.48) / 0.22)
    const travel = 0.81 * first + 0.15 * second + 0.04 * third
    const arc = (u: number, duration: number) => 0.5 * gravity * duration ** 2 * u * (1 - u)
    point.lerpVectors(this.start, this.landing, travel)
    point.y = this.radius + (this.start.y - this.radius) * (1 - first) +
      arc(first, flight) + arc(second, flight * 0.48) + arc(third, flight * 0.22)
    return travel
  }
}

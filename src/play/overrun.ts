import { MathUtils, type Vector3 } from 'three'
import type { Biscuit } from './biscuit.ts'
import { Skid } from './skid.ts'

const { lerp, smoothstep } = MathUtils
const slideStart = 0.78

// Pick a wide line at release, then draw the target in as he covers ground.
// Sometimes he corrects too far and passes the other side of the ball.
export class Overrun {
  private readonly sin
  private readonly cos
  private readonly runway
  private readonly side
  private readonly cross
  readonly pace

  constructor(dog: Biscuit, runway: number) {
    const { path, landing } = dog.fetch
    this.sin = (landing.x - dog.x) / runway
    this.cos = (landing.z - dog.z) / runway
    this.runway = runway
    this.cross = runway > 4 && Math.random() < 0.3
    // Reverse the whole curve near a screen edge so even an overcorrection
    // finishes in view. Elsewhere the same throw can miss on either side.
    const inside = path.side < 0 ? -1 : 1
    this.side = this.cross && path.nearEdge ? -inside : inside
    // If the player walked away while aiming, let the ball land before sliding.
    this.pace = Math.min(2.65, (runway - slideStart) / (path.duration - 0.15))
  }

  steer(dog: Biscuit, goal: Vector3) {
    const { landing } = dog.fetch
    const dx = landing.x - dog.x, dz = landing.z - dog.z
    const progress = 1 - (dx * this.sin + dz * this.cos) / this.runway
    const wide = Math.min(1.65, 0.3 * this.runway)
    // On a crossover he starts straightening out again, but too late.
    const aim = this.cross
      ? lerp(wide, -0.9, smoothstep(progress, 0.06, 0.6)) + 0.47 * smoothstep(progress, 0.53, 0.84)
      : lerp(wide, 0.43, smoothstep(progress, 0.08, 0.88))
    const offset = this.side * aim
    goal.copy(landing)
    goal.x += offset * this.cos
    goal.z -= offset * this.sin
    const ahead = dx * Math.sin(dog.yaw) + dz * Math.cos(dog.yaw)
    if (ahead < slideStart && progress > 0.5 && Math.hypot(dx, dz) < 1.2) return new Skid(dog, landing)
  }
}

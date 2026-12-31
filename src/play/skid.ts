import { MathUtils } from 'three'
import { clamp, wrap } from '../math.ts'
import type { Biscuit } from './biscuit.ts'

const { smoothstep } = MathUtils
const plant = 0.25 // distance from the body centre to the braced forepaws
const swing = 0.78
const release = 0.36

// Follow the forepaws, not the middle of the dog. The shoulders brake along
// the incoming line while the haunches swing out around the front contact.
export class Skid {
  private time = 0
  private readonly start
  private readonly side
  private readonly slide
  private readonly exit
  brace = 0
  rear = 0
  bank = 0

  constructor({ x, z, yaw, speed }: Biscuit, ball: { x: number; z: number }) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    this.start = { x, z, yaw, speed, sin, cos }
    const across = (ball.x - x) * cos - (ball.z - z) * sin
    const ahead = (ball.x - x) * sin + (ball.z - z) * cos
    this.side = Math.sign(across) || 1
    // The front feet skid just past the ball. Turn the last few degrees
    // towards it as they regain traction, then push off down that line.
    const past = 0.26
    this.slide = ahead - plant + past
    this.exit = Math.atan2(across, -past)
  }

  get done() {
    return this.time >= swing + release - 1e-8
  }

  move(dog: Biscuit, dt: number) {
    const { x, z, yaw, speed, sin, cos } = this.start
    this.time += dt
    const t = this.time
    // Match the incoming velocity and ease the front pair to rest.
    const u = clamp(t / swing)
    const slide = this.slide * smoothstep(u, 0, 1) + speed * swing * u * (1 - u) ** 2
    const quarter = this.side * Math.PI / 2
    // Overlap the push-off with the end of the quarter turn, so the hips
    // don't stall and then start turning again when the paws get traction.
    const turn = quarter * smoothstep(t, 0.09, swing + 0.07) +
      (this.exit - quarter) * smoothstep(t, swing - 0.1, swing + release)
    const push = clamp((t - swing) / release)
    const stride = dog.walkSpeed * (0.5 * release * push ** 2 + Math.max(0, t - swing - release))
    const forward = plant + slide - plant * Math.cos(turn) + stride * Math.cos(this.exit)
    const across = -plant * Math.sin(turn) + stride * Math.sin(this.exit)
    const nextX = x + sin * forward + cos * across
    const nextZ = z + cos * forward - sin * across
    const step = Math.hypot(nextX - dog.x, nextZ - dog.z)
    if (dt > 0) {
      dog.speed = step / dt
      dog.turnSpeed = wrap(yaw + turn - dog.yaw) / dt
    }
    dog.x = nextX
    dog.z = nextZ
    dog.yaw = wrap(yaw + turn)
    this.brace = smoothstep(t, 0, 0.125) * (1 - smoothstep(t, swing - 0.06, swing + release))
    this.rear = smoothstep(t, 0.13, 0.33) * (1 - smoothstep(t, swing, swing + release))
    this.bank = this.side * smoothstep(t, 0.1, 0.42) * (1 - smoothstep(t, 0.42, swing + release))
    return step
  }
}

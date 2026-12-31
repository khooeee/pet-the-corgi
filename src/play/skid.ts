import { MathUtils } from 'three'
import { clamp, wrap } from '../math.ts'
import type { Biscuit } from './biscuit.ts'

const { smoothstep } = MathUtils
const braking = 0.47
const duration = 0.9

// Brake along the incoming line, crossing onto the ball's line as the paws
// regain traction. The body can turn while momentum still carries it forward.
export class Skid {
  private time = 0
  private readonly start
  private readonly across
  private readonly direction
  brace = 0
  bank = 0

  constructor({ x, z, yaw, speed }: Biscuit, ball: { x: number; z: number }) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    this.start = { x, z, yaw, speed, sin, cos }
    this.across = (ball.x - x) * cos - (ball.z - z) * sin
    this.direction = Math.sign(this.across) || 1
  }

  get done() {
    return this.time >= duration - 1e-8
  }

  move(dog: Biscuit, dt: number) {
    const { x, z, yaw, speed, sin, cos } = this.start
    this.time += dt
    const t = this.time
    const stop = clamp(t / braking)
    const push = clamp((t - braking) / (duration - braking))
    const slide = speed * braking * stop * (1 - 0.5 * stop)
    const rebound = dog.walkSpeed * (0.5 * (duration - braking) * push ** 2 + Math.max(0, t - duration))
    const along = slide - rebound
    const side = this.across * smoothstep(t, 0.09, duration)
    const nextX = x + sin * along + cos * side
    const nextZ = z + cos * along - sin * side
    const turn = this.direction * Math.PI * smoothstep(t, 0.13, duration)
    const step = Math.hypot(nextX - dog.x, nextZ - dog.z)
    if (dt > 0) {
      dog.speed = step / dt
      dog.turnSpeed = wrap(yaw + turn - dog.yaw) / dt
    }
    dog.x = nextX
    dog.z = nextZ
    dog.yaw = wrap(yaw + turn)
    // Look over the inside shoulder before the hips catch up.
    dog.look = this.direction * 0.78 * smoothstep(t, 0, 0.29) * (1 - smoothstep(t, 0.4, 0.82))
    this.brace = smoothstep(t, 0, 0.16) * (1 - smoothstep(t, 0.28, 0.5))
    this.bank = this.direction * smoothstep(t, 0.18, braking) * (1 - smoothstep(t, braking, duration))
    return step
  }
}

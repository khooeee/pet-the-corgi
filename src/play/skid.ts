import { MathUtils } from 'three'
import { clamp, wrap } from '../math.ts'
import type { Biscuit } from './biscuit.ts'

const { smoothstep } = MathUtils
const plant = 0.25 // distance from the body centre to the braced forepaws
const pushTime = 0.34

// Brake on the forepaws, let the rump slide around them, then step the
// remaining angle to the ball once the paws have traction again.
export class Skid {
  private time = 0
  private readonly start
  private readonly side
  private readonly slide
  private readonly exit
  private readonly swing
  private readonly release
  private readonly angle
  brace = 0
  rear = 0
  bank = 0

  constructor({ x, z, yaw, speed }: Biscuit, ball: { x: number; z: number }) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    this.start = { x, z, yaw, speed, sin, cos }
    const across = (ball.x - x) * cos - (ball.z - z) * sin
    const ahead = (ball.x - x) * sin + (ball.z - z) * cos
    this.side = Math.sign(across) || 1
    const radians = MathUtils.degToRad(45 + 90 * Math.random())
    this.angle = this.side * radians
    this.swing = 0.39 + 0.39 * radians
    const past = 0.115 + 0.07 * radians
    this.slide = ahead - plant + past
    this.exit = Math.atan2(across, -past)
    this.release = 0.3 + 0.32 * Math.abs(this.exit - this.angle)
  }

  get done() {
    return this.time >= this.swing + this.release - 1e-8
  }

  move(dog: Biscuit, dt: number) {
    const { x, z, yaw, speed, sin, cos } = this.start
    const { swing, release, angle, exit } = this
    this.time += dt
    const t = this.time
    // Match the incoming speed and bleed it off over the available grass.
    const u = clamp(t / swing)
    const slide = this.slide * (1 - (1 - u) ** (speed * swing / this.slide))
    // Ease into the swing just after the forefeet catch. Bias the turn
    // towards the start so the hips are already slowing halfway through.
    const r = clamp((t - 0.085) / (swing - 0.085))
    const sweep = smoothstep(r, 0, 1) + 1.6 * r ** 2 * (1 - r) ** 2
    const turn = angle * sweep + (exit - angle) * smoothstep(t, swing - 0.055, swing + release)
    // Step round on the spot before pushing off. A shallow skid needs more
    // turning steps, not a longer stride through the ball.
    const remaining = swing + release - t
    const push = clamp(1 - remaining / pushTime)
    const stride = dog.walkSpeed * (0.5 * pushTime * push ** 2 + Math.max(0, -remaining))
    const forward = plant + slide - plant * Math.cos(turn) + stride * Math.cos(exit)
    const across = -plant * Math.sin(turn) + stride * Math.sin(exit)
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
    this.brace = smoothstep(t, 0, 0.125) * (1 - smoothstep(t, swing - 0.09, swing + release * 0.65))
    this.rear = smoothstep(t, 0.13, 0.33) * (1 - smoothstep(t, swing - 0.04, swing + release * 0.8))
    this.bank = this.side * smoothstep(u, 0.1, 0.44) * (1 - smoothstep(u, 0.44, 1))
    return step
  }
}

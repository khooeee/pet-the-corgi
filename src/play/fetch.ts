import { MathUtils, Vector3 } from 'three'
import { damp } from '../math.ts'
import type { Biscuit, Walker } from './biscuit.ts'

const { smoothstep } = MathUtils
type Phase = 'idle' | 'chase' | 'pickup' | 'return' | 'offer' | 'drop' | 'ready'

export class Fetch {
  phase: Phase = 'idle'
  readonly radius = 0.049
  readonly ball = new Vector3()
  readonly landing = new Vector3()
  private start = new Vector3()
  private elapsed = 0
  private side = 1
  spin = 0
  framing = 0
  lookDown = 0

  get active() {
    return this.phase !== 'idle' && this.phase !== 'ready'
  }

  get outbound() {
    return this.phase === 'chase' || this.phase === 'pickup'
  }

  get bend() {
    if (this.phase !== 'pickup') return 0
    return smoothstep(this.elapsed, 0, 0.36) * (1 - smoothstep(this.elapsed, 0.47, 0.86))
  }

  get grip() {
    if (this.phase === 'pickup') return smoothstep(this.elapsed, 0.36, 0.47)
    return this.phase === 'return' || this.phase === 'offer' ? 1 : 0
  }

  get jaw() {
    if (this.phase === 'pickup') return smoothstep(this.elapsed, 0, 0.31)
    if (this.phase === 'drop') return 1 - smoothstep(this.elapsed, 0.08, 0.31)
    return this.grip
  }

  private enter(phase: Phase) {
    this.phase = phase
    this.elapsed = 0
  }

  cancel() {
    this.enter('idle')
  }

  throw(player: Walker) {
    this.enter('chase')
    this.side *= -1
    const { x, z, yaw } = player
    const direction = yaw + this.side * (0.14 + Math.random() * 0.1)
    const range = 4 + Math.random() * 1.2
    this.start.set(x + 0.52 * Math.sin(yaw), 0.28, z - 0.52 * Math.cos(yaw))
    this.landing.set(x + range * Math.sin(direction), this.radius, z - range * Math.cos(direction))
    this.ball.copy(this.start)
  }

  private flight() {
    const t = this.elapsed
    // Each impact loses vertical and horizontal speed. The ball comes to rest in the grass.
    const first = Math.min(1, t / 0.66)
    const second = Math.min(1, Math.max(0, t - 0.66) / 0.32)
    const third = Math.min(1, Math.max(0, t - 0.98) / 0.15)
    const travel = 0.76 * first + 0.18 * second + 0.06 * third
    const arc = (u: number, duration: number) => 4.905 * duration ** 2 * u * (1 - u)
    this.ball.lerpVectors(this.start, this.landing, travel)
    this.ball.y = this.radius + (this.start.y - this.radius) * (1 - first) +
      arc(first, 0.66) + arc(second, 0.32) + arc(third, 0.15)
    this.spin = -travel * 17
  }

  update(dt: number, dog: Biscuit, player: Walker) {
    this.framing = damp(this.framing, this.active ? 1 : 0, this.active ? 12 : 4, dt)
    const returning = this.phase === 'offer' || this.phase === 'drop' || this.phase === 'ready'
    this.lookDown = damp(this.lookDown, returning ? 1 : 0, 5, dt)
    if (this.phase === 'idle' || this.phase === 'ready') return
    if (player.moving && (this.phase === 'offer' || this.phase === 'return')) {
      if (this.phase === 'offer') this.enter('return')
      dog.arriving = true
    }
    this.elapsed += dt
    const t = this.elapsed
    switch (this.phase) {
      case 'chase':
        this.flight()
        if (t >= 1.13 && !dog.arriving && dog.speed < 0.08) this.enter('pickup')
        break
      case 'pickup':
        if (t >= 0.86) {
          this.enter('return')
          dog.arriving = true
        }
        break
      case 'return':
        if (!dog.arriving && dog.speed < 0.08) this.enter('offer')
        break
      case 'offer':
        if (t >= 0.9) {
          this.start.copy(this.ball)
          this.enter('drop')
        }
        break
      case 'drop': {
        const height = Math.max(0, this.start.y - this.radius)
        const impact = Math.sqrt(height / 4.905)
        const bounce = Math.max(0, t - impact)
        this.ball.y = this.radius + Math.max(0, height - 4.905 * t * t, 4.905 * bounce * (0.14 - bounce))
        if (t >= impact + 0.14) this.enter('ready')
        break
      }
    }
  }
}

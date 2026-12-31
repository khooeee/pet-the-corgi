import { MathUtils, Vector3 } from 'three'
import { damp, wrap } from '../math.ts'
import type { Biscuit, Walker } from './biscuit.ts'
import { ThrowPath } from './throw-path.ts'

const { smoothstep } = MathUtils
const walkLimit = 3.2
const sprintRange = 5.2
type Phase = 'idle' | 'aim' | 'chase' | 'recover' | 'pickup' | 'return' | 'offer' | 'drop' | 'ready'

export class Fetch {
  phase: Phase = 'idle'
  readonly path = new ThrowPath()
  readonly radius = this.path.radius
  readonly landing = this.path.landing
  readonly ball = new Vector3()
  readonly goal = new Vector3()
  private dropStart = new Vector3()
  private elapsed = 0
  private pastBall = false
  private replay = false
  spin = 0
  framing = 0
  overview = 0
  anticipation = 0
  lookDown = 0

  get active() {
    return this.phase !== 'idle' && this.phase !== 'ready'
  }

  get aiming() {
    return this.phase === 'aim'
  }

  get outbound() {
    return this.phase === 'chase' || this.phase === 'recover' || this.phase === 'pickup'
  }

  get pace() {
    if (this.path.range <= walkLimit) return 0
    if (this.phase === 'chase') return this.path.range >= sprintRange ? 2.65 : 1.35
    if (this.phase === 'return') return 1.16
    return 0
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

  aim(player: Walker) {
    this.replay = this.phase === 'ready'
    this.path.prepare(player)
    this.enter('aim')
  }

  cancelAim() {
    if (this.aiming) this.enter(this.replay ? 'ready' : 'idle')
  }

  throw(dog: Biscuit) {
    if (!this.aiming) return
    const runway = Math.hypot(this.landing.x - dog.x, this.landing.z - dog.z)
    this.pastBall = this.path.range >= sprintRange && runway >= 3 && Math.random() < 0.2
    this.approach(dog)
    this.ball.copy(this.path.start)
    this.spin = 0
    this.enter('chase')
  }

  private approach(dog: Biscuit) {
    // Aim the chest short of the ball so his nose meets it when he dips.
    // On an overrun, pass just alongside the ball and brake a body length beyond it.
    const angle = Math.atan2(this.landing.x - dog.x, this.landing.z - dog.z)
    const forward = this.pastBall ? 0.98 : -0.4
    const side = this.pastBall ? 0.31 : 0
    this.goal.copy(this.landing)
    this.goal.x += forward * Math.sin(angle) + side * Math.cos(angle)
    this.goal.z += forward * Math.cos(angle) - side * Math.sin(angle)
  }

  update(dt: number, dog: Biscuit, player: Walker) {
    const flying = this.phase === 'chase' && this.elapsed < this.path.duration
    const track = this.active && !this.aiming && !flying
    this.framing = damp(this.framing, track ? 1 : 0, track ? 12 : 4, dt)
    this.overview = damp(this.overview, this.aiming || flying ? 1 : 0, this.aiming || flying ? 10 : 2.6, dt)
    this.anticipation = damp(this.anticipation, this.aiming ? 1 : 0, 8, dt)
    const returning = this.phase === 'offer' || this.phase === 'drop' || this.phase === 'ready'
    this.lookDown = damp(this.lookDown, returning ? 1 : 0, 5, dt)
    if (!this.active || this.aiming) return
    if (player.moving && (this.phase === 'offer' || this.phase === 'return')) {
      if (this.phase === 'offer') this.enter('return')
      dog.arriving = true
    }
    this.elapsed += dt
    const t = this.elapsed
    switch (this.phase) {
      case 'chase':
      case 'recover': {
        if (this.phase === 'chase') {
          const travel = this.path.sample(t, this.ball)
          this.spin = -travel * this.path.range * 4
          if (t < this.path.duration) break
        }
        if (dog.arriving || dog.speed >= 0.08) break
        if (this.pastBall) {
          this.pastBall = false
          this.approach(dog)
          this.enter('recover')
          dog.arriving = true
        } else {
          const facing = Math.atan2(this.landing.x - dog.x, this.landing.z - dog.z)
          if (Math.abs(wrap(facing - dog.yaw)) < 0.1) this.enter('pickup')
        }
        break
      }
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
          this.dropStart.copy(this.ball)
          this.enter('drop')
        }
        break
      case 'drop': {
        const height = Math.max(0, this.dropStart.y - this.radius)
        const impact = Math.sqrt(height / 4.905)
        const bounce = Math.max(0, t - impact)
        this.ball.y = this.radius + Math.max(0, height - 4.905 * t * t, 4.905 * bounce * (0.14 - bounce))
        if (t >= impact + 0.14) this.enter('ready')
        break
      }
    }
  }
}

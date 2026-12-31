import { MathUtils, Vector3 } from 'three'
import { clamp, damp, wrap } from '../math.ts'
import type { Biscuit, Walker } from './biscuit.ts'
import { Skid } from './skid.ts'
import { ThrowPath } from './throw-path.ts'

const { smoothstep } = MathUtils
const walkLimit = 3.2
const sprintRange = 5.2
const biteTime = 0.09
const muzzleReach = 0.4
const lastStep = 0.05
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
  skid?: Skid
  private replay = false
  private attention = 0
  private reach = 0
  spin = 0
  overview = 0
  anticipation = 0
  glance = 0

  get expectant() {
    return smoothstep(this.attention, 0, 1)
  }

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
    return smoothstep(this.reach, 0, 1)
  }

  get grip() {
    if (this.phase === 'pickup') return smoothstep(this.elapsed, 0, biteTime)
    return this.phase === 'return' || this.phase === 'offer' ? 1 : 0
  }

  get jaw() {
    if (this.phase === 'drop') return 1 - smoothstep(this.elapsed, 0.08, 0.31)
    return Math.max(this.grip, smoothstep(this.bend, 0.14, 0.9))
  }

  private enter(phase: Phase) {
    this.phase = phase
    this.elapsed = 0
    this.skid = undefined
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
    this.approach(Math.atan2(this.landing.x - dog.x, this.landing.z - dog.z))
    this.ball.copy(this.path.start)
    this.spin = 0
    this.enter('chase')
  }

  private approach(angle: number) {
    // Aim the chest short of the ball so his nose meets it when he dips.
    // On an overrun, pass just alongside the ball and brake a body length beyond it.
    const forward = this.pastBall ? 0.98 : -muzzleReach
    const side = this.pastBall ? (this.path.side < 0 ? -0.31 : 0.31) : 0
    this.goal.copy(this.landing)
    this.goal.x += forward * Math.sin(angle) + side * Math.cos(angle)
    this.goal.z += forward * Math.cos(angle) - side * Math.sin(angle)
  }

  private scoop(dt: number, dog: Biscuit) {
    if (dog.sit || dog.roll || dog.sploot) return
    const dx = this.landing.x - dog.x, dz = this.landing.z - dog.z
    const facing = Math.atan2(dx, dz)
    const angle = Math.abs(wrap(facing - dog.yaw))
    // After curving around the player, line up with the ball from the new heading.
    // Keep the original step-back target if he started too close to reach down.
    if (angle < 0.8 && Math.hypot(dx, dz) > muzzleReach + lastStep) this.approach(facing)
    const remaining = Math.hypot(this.goal.x - dog.x, this.goal.z - dog.z)
    const flight = this.phase === 'chase' ? this.path.duration - this.elapsed : 0
    // Reach farther ahead at speed. Allow for the shorter steps as he brakes,
    // and don't reach through a bouncing ball or dip while turning away from it.
    const lead = 0.18 + 0.29 * (this.pace || dog.walkSpeed)
    const approach = 1 - clamp((remaining - lastStep) / lead) ** 0.7
    const target = Math.min(approach, 1 - clamp(flight / 0.45), 1 - smoothstep(angle, 0.1, 0.8))
    this.reach += clamp(target - this.reach, -dt * 3, dt * 3)
    // Allow the last few centimetres of travel to carry the jaw over the ball.
    if (remaining < lastStep && flight <= 0 && angle < 0.1 && this.bend > 0.96) this.enter('pickup')
  }

  update(dt: number, dog: Biscuit, player: Walker) {
    // Keep the exact view at release, even for a quick throw during the rise.
    if (this.aiming) {
      this.overview = damp(this.overview, 1, 10, dt)
      this.path.moveWith(player)
    } else if (this.phase === 'idle') {
      this.overview = damp(this.overview, 0, 4, dt)
    }
    // Watch the bounce, then raise the head and wait for the next throw.
    const waiting = this.phase === 'ready' && dog.settled && !player.moving && !dog.pet.active && dog.pet.flinch < 0.05
    this.glance = damp(this.glance, this.phase === 'drop' ? 1 : 0, 8, dt)
    this.attention = clamp(this.attention + dt * (waiting ? 1.6 : -4))
    this.anticipation = damp(this.anticipation, this.aiming || waiting ? 1 : 0, 8, dt)
    // Lift as he starts the return turn, not before it. Ease out on cancellation too.
    if (!this.outbound || this.pastBall) this.reach = Math.max(0, this.reach - dt / 0.4)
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
          if (this.pastBall) {
            if (this.skid?.done) {
              this.pastBall = false
              this.approach(dog.yaw)
              this.enter('recover')
              dog.arriving = true
            } else if (!this.skid && Math.hypot(this.goal.x - dog.x, this.goal.z - dog.z) < 0.8) {
              this.skid = new Skid(dog, this.landing)
            }
            break
          }
        }
        this.scoop(dt, dog)
        break
      }
      case 'pickup':
        this.reach = Math.min(1, this.reach + dt * 3)
        if (t >= biteTime) {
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

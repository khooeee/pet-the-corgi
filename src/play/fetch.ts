import { MathUtils, Vector3 } from 'three'
import { clamp, damp, wrap } from '../math.ts'
import type { Biscuit, Walker } from './biscuit.ts'
import { Overrun } from './overrun.ts'
import { StepTurn } from './step-turn.ts'
import { WatchThrow } from './watch-throw.ts'
import type { Skid } from './skid.ts'
import { ThrowPath } from './throw-path.ts'

const { smoothstep } = MathUtils
const walkLimit = 3.2
const sprintRange = 5.2
const biteTime = 0.09
const muzzleReach = 0.4
const lastStep = 0.05
type Phase = 'idle' | 'aim' | 'loose' | 'chase' | 'recover' | 'pickup' | 'return' | 'offer' | 'drop' | 'ready'

export class Fetch {
  phase: Phase = 'idle'
  readonly path = new ThrowPath()
  readonly radius = this.path.radius
  readonly landing = this.path.landing
  readonly ball = new Vector3()
  readonly goal = new Vector3()
  private dropStart = new Vector3()
  private rollOut = new Vector3()
  private elapsed = 0
  private overrun?: Overrun
  private deliveries = 0
  private lastDrop = -Infinity
  skid?: Skid
  turnHome?: StepTurn
  watch?: WatchThrow
  private replay = false
  private attention = 0
  private reach = 0
  private braking = 0
  spin = 0
  overview = 0
  anticipation = 0
  glance = 0

  get stepTurn() {
    return this.turnHome ?? this.watch?.turn
  }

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

  // Let the muzzle lead while the weight shifts back onto the hind legs.
  get windup() {
    return this.phase === 'chase' ? 1 - smoothstep(this.elapsed, 0, 0.19) : 0
  }

  get launch() {
    return this.phase === 'chase' ? 1 - smoothstep(this.elapsed, 0.55, 0.8) : 0
  }

  get tightTurn() {
    return this.aiming || this.launch > 0 || this.phase === 'return'
  }

  get pace() {
    if (this.path.range <= walkLimit) return 0
    if (this.phase === 'chase') return this.overrun?.pace ?? (this.path.range >= sprintRange ? 2.65 : 1.35)
    if (this.phase === 'return') return 1.16
    return 0
  }

  get bend() {
    return smoothstep(this.reach, 0, 1)
  }

  get tracking() {
    // Follow the ball through the slide, then let the jaw lead the final reach.
    if (this.phase === 'recover') return 1 - smoothstep(this.bend, 0.66, 0.98)
    if (!this.overrun || this.phase !== 'chase') return 0
    // If he started near the landing spot the lob can pass behind his head.
    // Pick it up on the bounce rather than twisting around to follow it.
    return smoothstep(this.elapsed / this.path.flight, 1.16, 1.52)
  }

  approachSpeed(pace: number) {
    // A late brake still leaves enough momentum to slide past the ball.
    return MathUtils.lerp(pace, this.overrun ? 1.42 : 0.2, this.braking)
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
    this.turnHome = undefined
    this.watch = undefined
    this.overrun = undefined
    this.braking = 0
  }

  cancel() {
    this.enter('idle')
  }

  aim(player: Walker) {
    this.replay = this.phase === 'ready'
    this.path.prepare(player)
    this.enter('aim')
    this.watch = new WatchThrow()
  }

  cancelAim() {
    if (this.aiming) this.enter(this.replay ? 'ready' : 'idle')
  }

  throw(dog: Biscuit) {
    if (!this.aiming) return
    this.ball.copy(this.path.start)
    this.spin = 0
    // Decide at release: waking up mid-flight never queues a delayed chase.
    if (dog.resting) return this.enter('loose')
    this.enter('chase')
    if (dog.time - this.lastDrop > 15) this.deliveries = 0
    const dx = this.landing.x - dog.x, dz = this.landing.z - dog.z
    const runway = Math.hypot(dx, dz)
    if (this.path.range >= sprintRange && runway >= 3 && Math.random() < 0.2) {
      this.overrun = new Overrun(dog, runway)
    } else this.approach(Math.atan2(dx, dz))
  }

  private approach(angle: number) {
    // Aim the chest short of the ball so his nose meets it when he dips.
    this.goal.copy(this.landing)
    this.goal.x -= muzzleReach * Math.sin(angle)
    this.goal.z -= muzzleReach * Math.cos(angle)
  }

  private approachBall(dt: number, dog: Biscuit) {
    if (dog.sit || dog.roll || dog.sploot) return
    const dx = this.landing.x - dog.x, dz = this.landing.z - dog.z
    const facing = Math.atan2(dx, dz)
    const angle = Math.abs(wrap(facing - dog.yaw))
    // After curving around the player, line up with the ball from the new heading.
    // Keep the original step-back target if he started too close to reach down.
    const distance = Math.hypot(dx, dz)
    if (this.overrun) this.skid = this.overrun.steer(dog, this.goal)
    else if (angle < 0.8 && distance > muzzleReach + lastStep) this.approach(facing)
    const remaining = Math.hypot(this.goal.x - dog.x, this.goal.z - dog.z)
    const flight = this.phase === 'chase' ? this.path.duration - this.elapsed : 0
    const pace = this.pace || dog.walkSpeed
    const stoppingDistance = 0.58 * pace - 0.1
    const lead = stoppingDistance + 0.34
    const gap = this.overrun ? distance - muzzleReach : remaining
    this.braking = this.overrun ? 1 - smoothstep(gap, 0, lead) : clamp(1 - gap / stoppingDistance) ** 1.23
    // Lower the shoulders over the whole braking distance. Stay low on a miss
    // without closing the jaw until he comes back in line with the ball.
    const reach = 1 - clamp((gap - lastStep) / lead) ** 0.78
    const ready = 1 - clamp(flight / 0.7)
    const aligned = this.overrun ? 0.61 : 1 - smoothstep(angle, 0.1, 0.8)
    const target = Math.min(reach, ready, aligned)
    // Don't bob back up between the slide and the shorter recovery steps.
    const lift = this.phase === 'recover' ? 0 : -dt * 1.6
    this.reach += clamp(target - this.reach, lift, dt * 1.6)
    if (this.overrun) return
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
    const waiting = this.phase === 'ready' && dog.settled && !player.moving && !dog.pet.active
    this.glance = damp(this.glance, this.phase === 'drop' ? 1 : 0, 8, dt)
    this.attention = clamp(this.attention + dt * (waiting ? 1.6 : -4))
    const alert = this.aiming && !dog.resting
    this.anticipation = damp(this.anticipation, alert || waiting ? 1 : 0, alert ? 16 : 8, dt)
    // Lift as he starts the return turn, not before it. Ease out on cancellation too.
    if (!this.outbound) this.reach = Math.max(0, this.reach - dt / 0.4)
    if (!this.active || this.aiming) return
    if (player.moving && (this.phase === 'offer' || this.phase === 'return')) {
      if (this.phase === 'offer') this.enter('return')
      dog.arriving = true
    }
    this.elapsed += dt
    const t = this.elapsed
    if (this.phase === 'loose' || this.phase === 'chase') {
      this.spin = -this.path.sample(t, this.ball) * this.path.range * 4
    }
    switch (this.phase) {
      case 'loose':
        if (t >= this.path.duration) this.enter('ready')
        break
      case 'chase':
      case 'recover':
        if (!this.skid) this.approachBall(dt, dog)
        else if (this.skid.done) {
          this.approach(dog.yaw)
          this.enter('recover')
          dog.arriving = true
        }
        break
      case 'pickup':
        this.reach = Math.min(1, this.reach + dt * 3)
        if (t >= biteTime) {
          this.enter('return')
          dog.arriving = true
          const home = dog.beside(player)
          const dx = home.x - dog.x, dz = home.z - dog.z
          const angle = wrap(Math.atan2(dx, dz) - dog.yaw)
          const distance = Math.hypot(dx, dz)
          if (distance > 0.4 && Math.abs(angle) > 0.45) this.turnHome = new StepTurn(dog, angle, distance)
        }
        break
      case 'return':
        // If the player walks into the arc, yield to normal avoidance before
        // a collision can push him away from his planted paw.
        if (this.turnHome && (this.turnHome.done || Math.hypot(player.x - dog.x, player.z - dog.z) < 0.9)) {
          this.turnHome = undefined
        }
        if (!dog.arriving && dog.speed < 0.08) this.enter('offer')
        break
      case 'offer':
        if (t >= 0.9) {
          this.dropStart.copy(this.ball)
          // Roll just clear of the paw he stretches forward for a nap.
          this.rollOut.set(Math.cos(dog.yaw), 0, -Math.sin(dog.yaw)).multiplyScalar(0.14)
          this.enter('drop')
        }
        break
      case 'drop': {
        const height = Math.max(0, this.dropStart.y - this.radius)
        const impact = Math.sqrt(height / 4.905)
        const bounce = Math.max(0, t - impact)
        const roll = smoothstep(t, 0, impact + 0.14)
        this.ball.copy(this.dropStart).addScaledVector(this.rollOut, roll)
        this.spin = -roll * 0.14 / this.radius
        this.ball.y = this.radius + Math.max(0, height - 4.905 * t * t, 4.905 * bounce * (0.14 - bounce))
        if (t >= impact + 0.14) {
          this.enter('ready')
          this.lastDrop = dog.time
          if (++this.deliveries === 5) {
            this.deliveries = 0
            dog.nap()
          }
        }
        break
      }
    }
  }
}

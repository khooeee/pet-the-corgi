import { clamp, damp, wrap } from '../math.ts'
import type { Zone } from '../dog/pelt.ts'
import { Petting } from './petting.ts'
import { Fetch } from './fetch.ts'
import { Curiosity } from './curiosity.ts'

type Point = { x: number; z: number }
export type Walker = Point & { yaw: number; moving: boolean }
type Command = 'stand' | 'sit' | 'roll' | 'sploot'
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const smooth = (t: number) => t * t * (3 - 2 * t)

export class Biscuit {
  x = -0.07
  z = -3.1
  yaw = 0
  speed = 0
  turnSpeed = 0
  rockBack = 0
  trot = 0
  sprint = 0
  readonly walkSpeed = 0.66
  private readonly turnRadius = 0.24
  step = 0
  time = 0
  wait = 12
  rest = 0
  resting = false
  arriving = true
  command: Command = 'stand'
  private pose: Command = 'stand'
  private progress = 0
  // A sploot connects a sit (-1) and a roll (+1) without raising the hips.
  private groundShift = 0
  readonly pet = new Petting()
  readonly fetch = new Fetch()
  readonly curiosity = new Curiosity()
  look = 0
  sniff = 0
  private nextSmile = 4.5
  private smileUntil = -Infinity
  private grin = 0

  get smile() {
    return smooth(this.grin)
  }

  get pawSpeed() {
    return Math.hypot(this.speed, this.turnRadius * this.turnSpeed, this.fetch.watch?.sidestep ?? 0)
  }

  get stride() {
    // Shorten the whole stride as his legs fold, then take small steps
    // around the ball instead of stretching the hind legs sideways.
    const pivot = this.fetch.tightTurn ? clamp(Math.abs(this.turnSpeed) / 2.8) : 0
    const shortStep = this.fetch.aiming ? 0.23 * (1 - this.trot) : 0
    const shorten = Math.max(0.49 * this.fetch.bend ** 2, 0.44 * pivot, shortStep)
    return (0.46 + 0.11 * this.trot + 0.31 * this.sprint ** 2) * (1 - shorten)
  }

  get settled() {
    if (this.arriving || this.resting || this.groundShift || this.fetch.active) return false
    if (this.command === 'stand') return this.progress === 0
    return this.pose === this.command && this.progress === 1
  }
  get sit() {
    return this.pose === 'sit' ? smooth(this.progress) : smooth(Math.max(0, -this.groundShift))
  }
  get roll() {
    return this.pose === 'roll' ? smooth(this.progress) : smooth(Math.max(0, this.groundShift))
  }
  get sploot() {
    return this.pose === 'sploot' ? smooth(this.progress) - smooth(Math.abs(this.groundShift)) : 0
  }

  call(command: Command = 'stand') {
    this.fetch.cancel()
    this.prepare(command)
  }

  private prepare(command: Command) {
    this.command = command
    this.resting = false
    this.wait = 12
    this.pet.release()
    this.arriving = true
  }

  nap() {
    this.resting = true
    this.arriving = false
    this.wait = 60 + Math.random() * 60
  }

  aimFetch(player: Walker) {
    if (!this.resting) this.prepare('stand')
    this.arriving = false
    this.fetch.aim(player)
  }

  throwBall() {
    if (!this.fetch.aiming) return
    this.arriving = !this.resting
    this.fetch.throw(this)
  }

  private get settledDown() {
    return (this.command === 'sploot' || this.command === 'roll') && this.settled
  }

  growl() {
    this.pet.warn()
    // Don't stand up mid-growl if the touch caught him napping.
    this.wait = this.resting ? Math.max(this.wait, 1.2) : 15
    this.smileUntil = this.time
    this.nextSmile = Math.max(this.nextSmile, this.time + 3)
  }

  stroke(zone: Zone, amount: number, direction = 1, gesture: 'pat' | 'drag' = 'pat') {
    if (gesture === 'drag' && this.settledDown) this.pet.rub(amount)
    this.pet.stroke(zone, amount, direction)
    this.wait = 15
    this.resting = false
  }

  private expression(dt: number) {
    const relaxed = this.settled && this.command !== 'roll' && this.rest < 0.05 && this.speed < 0.1
    const happy = this.pet.joy > 0.3 && this.time >= this.smileUntil + 6
    if (!relaxed) this.smileUntil = Math.min(this.time, this.smileUntil)
    else if (this.time >= this.nextSmile || happy) {
      this.smileUntil = this.time + 2 + Math.random() * 0.8
      this.nextSmile = this.smileUntil + 10 + Math.random() * 7
    }
    this.grin = clamp(this.grin + dt * (this.time < this.smileUntil ? 2.3 : -3))
    // Keep the current sniff depth when the growl interrupts a smile or a sniff.
    const sniff = (1 - this.smile) * Math.max(0, Math.cos(this.time * 0.71 + 1.3)) ** 12
    this.sniff = damp(this.sniff, sniff * (1 - this.curiosity.ears), 24 * (1 - this.pet.flinch) ** 3, dt)
    this.curiosity.update(dt, this)
  }

  private changePose(dt: number, ready: boolean) {
    const wanted = this.resting ? 'sploot' : this.command
    // Spring to his feet for the ball, even if it leaves the hand mid-rise.
    if (wanted === 'stand' && (this.fetch.aiming || this.fetch.outbound)) dt *= 1.7
    if (this.progress === 1 && wanted !== 'stand' && wanted !== this.pose && this.pose !== 'sploot') {
      this.groundShift = this.pose === 'sit' ? -1 : 1
      this.pose = 'sploot'
    }
    // A new cue can reverse the transfer or continue through a sploot to the other pose.
    const end = wanted === 'sit' ? -1 : wanted === 'roll' ? 1 : 0
    if (this.progress === 1 && this.pose === 'sploot' && (this.groundShift || end)) {
      const goal = end * this.groundShift < 0 ? 0 : end
      const step = dt * (this.groundShift < 0 || goal < 0 ? 0.95 : 0.8)
      this.groundShift += clamp(goal - this.groundShift, -step, step)
      if (Math.abs(this.groundShift) === 1) {
        this.pose = this.groundShift < 0 ? 'sit' : 'roll'
        this.groundShift = 0
      }
      return
    }
    if (this.progress === 0) this.pose = wanted
    const connected = this.pose === wanted || this.pose === 'sploot' || wanted === 'sploot'
    const target = ready && wanted !== 'stand' && connected ? 1 : 0
    const pace = this.pose === 'roll' ? 0.9 : 1.3
    this.progress += clamp(target - this.progress, -dt * pace, dt * pace)
  }

  update(dt: number, player: Walker) {
    this.time += dt
    this.pet.update(dt, this.settledDown)
    if (!this.pet.held) this.wait -= dt
    const near = distance(this, player)
    const outOfReach = !this.arriving && (near > 2.1 || near < 0.86)
    if (!this.resting && !this.fetch.active && (outOfReach || (this.command !== 'stand' && player.moving))) this.call()
    this.fetch.update(dt, this, player)
    if (this.resting) {
      if (this.wait <= 0) {
        this.resting = false
        this.wait = 18
      }
    } else if (this.fetch.active) this.wait = 15
    else if (this.wait <= 0 && this.command === 'stand' && !this.arriving) this.nap()
    this.rest = damp(this.rest, this.resting ? 1 : 0, 4, dt)
    const { skid, turnHome } = this.fetch
    const previousYaw = this.yaw
    const step = (skid ?? turnHome)?.move(this, dt) ?? this.steer(dt, player, near)
    // Shift his weight without moving his footprints. Fade it out even if
    // a throw or another cue interrupts the turn.
    const load = this.fetch.watch?.rockBack ?? this.fetch.windup * (1 - clamp(this.speed / this.walkSpeed))
    this.rockBack = damp(this.rockBack, load, 18, dt)
    // Change footfall timing as Biscuit accelerates, then settle back into a walk.
    const running = this.fetch.pace > 0 || this.fetch.aiming
    this.trot = damp(this.trot, running ? smooth(clamp((this.speed - 0.68) / 0.46)) : 0, 9, dt)
    this.sprint = damp(this.sprint, running ? smooth(clamp((this.speed - 1.4) / 1.04)) : 0, 9, dt)
    // The paws travel around the body on turns, but brace against the ground in a skid.
    const turn = this.progress ? 0 : wrap(this.yaw - previousYaw)
    this.step += Math.hypot(step, this.turnRadius * turn) * (1 - (skid?.brace ?? 0)) / this.stride
    this.expression(dt)
    if (!this.resting && !this.fetch.aiming && distance(this, player) < 0.73) {
      const a = Math.atan2(this.x - player.x, this.z - player.z)
      this.x = player.x + 0.73 * Math.sin(a)
      this.z = player.z + 0.73 * Math.cos(a)
    }
  }

  beside(player: Walker) {
    const forward = 1.29, side = 0.15
    return {
      x: player.x + Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side,
      z: player.z - Math.cos(player.yaw) * forward + Math.sin(player.yaw) * side,
    }
  }

  private steer(dt: number, player: Walker, near: number) {
    if (this.resting) {
      this.changePose(dt, true)
      this.speed = this.turnSpeed = 0
      this.look = damp(this.look, 0, 4, dt)
      return 0
    }
    if (this.fetch.watch) {
      this.changePose(dt, false)
      if (this.progress === 0) return this.fetch.watch.move(this, player, dt)
      return 0
    }
    const chase = this.fetch.outbound
    const goal = chase ? this.fetch.goal : this.beside(player)
    const remaining = distance(this, goal)
    if (remaining < (chase ? 0.02 : 0.052)) this.arriving = false
    const viewer = Math.atan2(player.x - this.x, player.z - this.z)
    const angle = chase ? Math.atan2(this.fetch.landing.x - this.x, this.fetch.landing.z - this.z) : viewer
    const facing = chase ? angle : angle - 0.72
    const turning = this.progress === 0 && Math.abs(wrap(facing - this.yaw)) > 0.08
    const ready = !this.arriving && !turning && this.speed < 0.1
    this.changePose(dt, ready)

    const scooping = this.fetch.phase === 'pickup'
    const walk = this.arriving && this.progress === 0 && !this.pet.active && !scooping
    let yaw = this.roll && !this.groundShift ? this.yaw : facing - 0.23 * this.sploot
    if (walk) {
      yaw = Math.atan2(goal.x - this.x, goal.z - this.z)
      // Approach from the side if the viewer is between Biscuit and the destination.
      const ahead = wrap(yaw - viewer)
      const along = near * Math.cos(ahead)
      if (near < 1.26 && along > 0 && along < remaining) {
        const tangent = Math.acos(clamp((near - 0.76) * 1.3))
        yaw = viewer + (ahead < 0 ? -1 : 1) * Math.max(tangent, Math.abs(ahead))
      }
    }
    // Let the muzzle clear the grass before swinging the ball around.
    const lifting = this.fetch.phase === 'return' ? this.fetch.bend : 0
    const launch = walk ? this.fetch.launch : 0
    // Let the head go first, swing the shoulders through, then ease out
    // over the last part of the arc rather than snapping onto the line.
    const response = 1 + 0.5 * launch
    const rate = 2.8 + launch * (2 - 4 * this.fetch.windup)
    const limit = dt * rate * (1 - 0.85 * lifting ** 3)
    const turn = clamp(damp(0, wrap(yaw - this.yaw), walk ? 9 : 5.5, dt), -limit, limit)
    this.yaw = wrap(this.yaw + turn)
    this.turnSpeed = damp(this.turnSpeed, this.progress || !dt ? 0 : turn / dt, 14 * response, dt)
    const pace = this.fetch.pace || (player.moving ? 1.04 : this.walkSpeed)
    const target = chase ? this.fetch.approachSpeed(pace) : Math.min(remaining * 3.4, pace)
    // Gather the last turning steps into a walk before the running stride.
    const error = wrap(yaw - this.yaw)
    const aligned = clamp(Math.cos(error))
    const gather = launch * smooth(clamp((Math.abs(error) - 0.05) / 0.24))
    const paceLimit = target - gather * Math.max(0, target - this.walkSpeed)
    const speed = walk ? paceLimit * (chase ? aligned ** 3 : aligned) : 0
    this.speed = damp(Math.max(0, this.speed), speed, 7 * response, dt)
    // Carry the last step through the bite rather than freezing on the approach mark.
    const step = scooping ? this.speed * dt : walk ? Math.min(remaining, this.speed * dt) : 0
    this.x += step * Math.sin(this.yaw)
    this.z += step * Math.cos(this.yaw)
    // Lead with the muzzle at release, then straighten as the shoulders catch up.
    if (launch) {
      const lead = launch * clamp(error * 0.65, -0.65, 0.65)
      const change = damp(0, lead - this.look, 6 + 12 * launch, dt)
      this.look += clamp(change, -7.5 * dt, 7.5 * dt)
    } else {
      this.look = damp(this.look, walk ? 0 : clamp(wrap(angle - this.yaw), -0.94, 0.94), 6, dt)
    }
    return step
  }
}

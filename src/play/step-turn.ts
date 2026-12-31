import { MathUtils, Vector3 } from 'three'
import { clamp, damp, wrap } from '../math.ts'
import type { Biscuit } from './biscuit.ts'

const { smoothstep } = MathUtils
const pushTime = 0.36
const inside = 0.103, trail = 0.1, plantTime = 0.1

// Distance covered while smoothly accelerating from rest to unit speed.
function ramp(t: number, duration: number) {
  const u = clamp(t / duration)
  return duration * u ** 3 * (1 - 0.5 * u) + Math.max(0, t - duration)
}

// Work in the starting frame, with +x on the inside of the turn. First turn
// over the supporting forepaw, then carry the shoulders around a walking arc.
export class StepTurn {
  private readonly side
  private readonly tempo
  private readonly lift
  private readonly settle
  private readonly start
  private readonly plant
  private readonly handoff
  private readonly radius
  private readonly centre = new Vector3()
  private readonly rate
  private readonly duration
  private readonly pace
  private readonly current = new Vector3()
  private time = 0
  private heading = 0
  weight = 0
  lean = 0

  constructor(dog: Biscuit, angle: number, distance = 0) {
    const { x, z, yaw, speed, fetch } = dog
    // Leave time to sit back on the last backing step, then let the
    // shoulders slow down before the feet push off in the new direction.
    this.tempo = fetch.aiming ? 1.9 : 1
    this.lift = fetch.aiming ? 0.56 : 0.34
    this.settle = fetch.aiming ? 0.76 : pushTime
    this.start = { x, z, yaw, speed, sin: Math.sin(yaw), cos: Math.cos(yaw) }
    // On a near reversal either way is short. Turn inwards from the screen edge.
    const bend = Math.abs(angle)
    this.side = Math.sign(!fetch.aiming && bend > 2.88 && fetch.path.side ? fetch.path.side : angle)
    this.plant = 0.209 + this.side * 0.024 // forepaw reach and stagger
    this.handoff = Math.min(0.52, bend * 0.41)
    const room = smoothstep(distance, 0.4, 2.6)
    this.radius = fetch.aiming ? inside :
      0.14 + room * (0.06 + 0.06 * clamp(speed / 0.3)) + 0.055 * (1 - smoothstep(bend, 1, 3))
    // Change sides through a fixed angle while watching the hand. After a
    // pickup, leave the arc tangent to the trip home instead.
    let sweep = bend
    if (!fetch.aiming) {
      this.arcCentre(this.handoff)
      const dx = distance * Math.sin(angle) * this.side - this.centre.x
      const dz = distance * Math.cos(angle) - this.centre.z - speed * plantTime / 2
      const bearing = Math.atan2(dx, dz)
      sweep = (bearing < 0 && dz < 0 ? bearing + 2 * Math.PI : bearing) +
        Math.asin(clamp(this.radius / Math.hypot(dx, dz)))
    }
    this.rate = Math.min(2.26 + 0.22 * room, sweep / 0.43)
    this.duration = sweep / this.rate + (this.lift + this.settle) / 2
    this.pace = Math.min(fetch.pace || dog.walkSpeed, 0.53 + room * 0.52) / this.tempo
  }

  get rockBack() {
    return this.tempo > 1 ? 1 - smoothstep(this.time, 0.14, this.lift) : 0
  }

  get done() {
    return this.time >= this.duration
  }

  // Carry the centre of the walking arc with the forepaw pivot until the
  // shoulders take the lead. The hips then follow instead of whipping around.
  private arcCentre(pivot: number) {
    const sin = Math.sin(pivot), cos = Math.cos(pivot)
    this.centre.x = inside + (this.radius - inside) * cos - (this.plant + trail) * sin
    this.centre.z = this.plant - (this.radius - inside) * sin - (this.plant + trail) * cos
  }

  // Sample the same path for the body now and each foot at its contact time.
  private sample(t: number, point: Vector3) {
    const push = ramp(t - this.duration + pushTime, pushTime)
    const brake = ramp(t - this.duration + this.settle, this.settle)
    const angle = this.rate * (ramp(t, this.lift) - brake)
    const sin = Math.sin(angle), cos = Math.cos(angle)
    const arc = ramp(angle - 0.32 * this.handoff, 1.36 * this.handoff)
    this.arcCentre(angle - arc)
    const reach = trail + this.pace * push
    const carry = this.start.speed * (t - ramp(t, plantTime)) / this.tempo
    point.x = this.centre.x - this.radius * cos + reach * sin
    point.z = this.centre.z + this.radius * sin + reach * cos + carry
    return angle
  }

  move(dog: Biscuit, dt: number) {
    this.time += dt * this.tempo
    const { start, side, time, current } = this
    this.heading = this.sample(time, current)
    const yaw = wrap(start.yaw + side * this.heading)
    const x = start.x + start.sin * current.z + start.cos * side * current.x
    const z = start.z + start.cos * current.z - start.sin * side * current.x
    const step = Math.hypot(x - dog.x, z - dog.z)
    if (dt > 0) {
      // Keep the incoming paw motion signed until the backing step stops.
      dog.speed = this.start.speed < 0 && time < plantTime ? this.start.speed * (1 - time / plantTime) : step / dt
      dog.turnSpeed = wrap(yaw - dog.yaw) / dt
    }
    dog.x = x
    dog.z = z
    dog.yaw = yaw
    this.weight = smoothstep(time, 0, plantTime) * smoothstep(this.duration - time, 0, 0.24)
    this.lean = side * this.weight * (1 - 0.65 * smoothstep(time, 0.24, 0.55))
    const lead = side * 0.48 * smoothstep(time, 0.025, 0.34) * smoothstep(this.duration - time, 0.05, 0.65)
    if (!dog.fetch.aiming) dog.look = damp(dog.look, lead, 13, dt)
    return step
  }

  paw(target: Vector3, front: boolean, s: number, restZ: number) {
    const inner = s === this.side
    // Keep the inside forepaw down while the outside forepaw steps past it.
    // Stagger the rear pair, which have farther to travel during the pivot.
    const support = this.tempo > 1 ? 0.36 : 0.3
    const firstLift = front ? (inner ? support : 0.14) : (inner ? 0.04 : 0.165)
    const cycle = front ? 0.29 : 0.246, air = front ? 0.17 : 0.16
    const time = Math.max(0, this.time - firstLift)
    const beat = Math.floor(time / cycle)
    const swing = clamp((time - beat * cycle) / air)
    // Aim for the middle of the next stance. Only move this anchor while
    // the paw is in the air, so each print stays put as the body passes.
    const contact = firstLift + beat * cycle - (cycle - air) / 2
    const planted = beat === 0 ? plantTime : contact
    const stride = smoothstep(swing, 0, 1)
    const at = MathUtils.lerp(planted, contact + cycle, stride)
    const angle = this.sample(at, foot)
    const spread = front ? 0.011 * (1 - clamp(beat + stride)) : 0
    const across = (inner ? 1 : -1) * (0.092 + spread)
    foot.x += across * Math.cos(angle) + restZ * Math.sin(angle)
    foot.z += restZ * Math.cos(angle) - across * Math.sin(angle)
    foot.sub(this.current).applyAxisAngle(up, -this.heading)
    foot.x = s * clamp(foot.x * (inner ? 1 : -1), 0.031, 0.155)
    foot.y = 0.018 + 0.035 * Math.sin(Math.PI * swing) ** 2
    // If the incoming or outgoing gait is out of phase, take a small
    // connecting step rather than dragging a planted paw across the grass.
    const remaining = this.duration - this.time
    // Hand the two diagonal pairs back to the normal gait in sequence.
    const release = front === inner ? smoothstep(remaining, 0.14, 0.34) : smoothstep(remaining, 0, 0.18)
    const weight = smoothstep(this.time, 0, plantTime) * release
    const gap = Math.hypot(foot.x - target.x, foot.z - target.z)
    const lift = Math.min(0.012, 0.23 * gap) * 4 * weight * (1 - weight)
    target.lerp(foot, weight)
    target.y = Math.max(target.y, 0.018 + lift)
    return this.side * (angle - this.heading) * weight
  }
}

const foot = new Vector3(), up = new Vector3(0, 1, 0)

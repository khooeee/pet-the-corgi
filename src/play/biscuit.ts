import { clamp, damp, wrap } from '../math.ts'
import type { Zone } from '../dog/pelt.ts'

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
  step = 0
  time = 0
  wait = 12
  rest = 0
  resting = false
  arriving = true
  command: Command = 'stand'
  private pose: Command = 'stand'
  private progress = 0
  side = 0
  zone: Zone = 'head'
  joy = 0
  pet = 0
  look = 0
  tilt = 0
  private nextSmile = 4.5
  private smileUntil = -Infinity
  private grin = 0

  get smile() {
    return smooth(this.grin)
  }

  get settled() {
    if (this.arriving || this.resting) return false
    if (this.command === 'stand') return this.progress === 0
    return this.pose === this.command && this.progress === 1
  }
  get sit() {
    return this.pose === 'sit' ? smooth(this.progress) : 0
  }
  get roll() {
    return this.pose === 'roll' ? smooth(this.progress) : 0
  }
  get sploot() {
    return this.pose === 'sploot' ? smooth(this.progress) : 0
  }

  call(command: Command = 'stand') {
    this.command = command
    this.resting = false
    this.wait = 12
    this.side = 0
    this.arriving = true
  }

  stroke(zone: Zone, amount: number) {
    this.zone = zone
    this.wait = 15
    this.pet = 0.43
    this.resting = false
    this.joy = clamp(this.joy + amount)
    this.tilt = zone === 'ear' ? 0.22 : 0.08
    if (this.command === 'stand' && (zone === 'back' || zone === 'rump')) this.side = 3
  }

  private expression(dt: number) {
    const relaxed = this.settled && this.command !== 'roll' && this.rest < 0.05 && this.speed < 0.1
    const happy = this.joy > 0.3 && this.time >= this.smileUntil + 6
    if (!relaxed) this.smileUntil = Math.min(this.time, this.smileUntil)
    else if (this.time >= this.nextSmile || happy) {
      this.smileUntil = this.time + 2 + Math.random() * 0.8
      this.nextSmile = this.smileUntil + 10 + Math.random() * 7
    }
    this.grin = clamp(this.grin + dt * (this.time < this.smileUntil ? 2.3 : -3))
  }

  update(dt: number, player: Walker) {
    this.time += dt
    this.wait -= dt
    this.side -= dt
    this.pet = Math.max(0, this.pet - dt)
    this.joy = Math.max(0, this.joy - dt * 0.17)
    this.tilt = damp(this.tilt, 0, 3, dt)
    const near = distance(this, player)
    const outOfReach = !this.arriving && (near > 2.1 || near < 0.86)
    if (outOfReach || (this.command !== 'stand' && player.moving)) this.call()
    if (this.wait <= 0 && this.command === 'stand' && !this.arriving) {
      this.resting = !this.resting
      this.wait = this.resting ? 6 : 18
    }
    const forward = 1.29
    const side = 0.15
    const goal = {
      x: player.x + Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side,
      z: player.z - Math.cos(player.yaw) * forward + Math.sin(player.yaw) * side,
    }
    const remaining = distance(this, goal)
    if (remaining < 0.052) this.arriving = false
    this.rest = damp(this.rest, this.resting ? 1 : 0, 4, dt)
    const angle = Math.atan2(player.x - this.x, player.z - this.z)
    const facing = angle - (this.side > 0 ? 1.15 : 0.72)
    const turning = this.progress === 0 && Math.abs(wrap(facing - this.yaw)) > 0.08
    const ready = !this.arriving && !turning && this.speed < 0.1
    // Naps use the same stretch. Return to standing before changing poses.
    const wanted = this.resting ? 'sploot' : this.command
    if (this.progress === 0) this.pose = wanted
    const target = ready && wanted !== 'stand' && this.pose === wanted ? 1 : 0
    const pace = this.pose === 'roll' ? 0.9 : 1.3
    this.progress += clamp(target - this.progress, -dt * pace, dt * pace)

    const walk = this.arriving && this.progress === 0 && !this.pet
    let yaw = this.roll ? this.yaw : facing - 0.23 * this.sploot
    if (walk) {
      yaw = Math.atan2(goal.x - this.x, goal.z - this.z)
      // Approach from the side if the viewer is between Biscuit and the destination.
      const ahead = wrap(yaw - angle)
      const along = near * Math.cos(ahead)
      if (near < 1.26 && along > 0 && along < remaining) {
        const tangent = Math.acos(clamp((near - 0.76) * 1.3))
        yaw = angle + (ahead < 0 ? -1 : 1) * Math.max(tangent, Math.abs(ahead))
      }
    }
    const turn = damp(0, wrap(yaw - this.yaw), walk ? 9 : 5.5, dt)
    this.yaw = wrap(this.yaw + clamp(turn, -dt * 4, dt * 4))
    const speed = walk ? Math.min(remaining * 3.4, 2) * clamp(Math.cos(yaw - this.yaw)) : 0
    this.speed = damp(this.speed, speed, 9, dt)
    if (walk) {
      const step = Math.min(remaining, this.speed * dt)
      this.x += step * Math.sin(this.yaw)
      this.z += step * Math.cos(this.yaw)
      this.step += step * 13.8
    }
    this.look = damp(this.look, walk ? 0 : clamp(wrap(angle - this.yaw), -0.94, 0.94), 6, dt)
    this.expression(dt)
    if (distance(this, player) < 0.73) {
      const a = Math.atan2(this.x - player.x, this.z - player.z)
      this.x = player.x + 0.73 * Math.sin(a)
      this.z = player.z + 0.73 * Math.cos(a)
    }
  }
}

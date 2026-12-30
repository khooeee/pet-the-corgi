import { clamp, damp, wrap } from '../math.ts'
import type { Zone } from '../dog/pelt.ts'

type Point = { x: number; z: number }
export type Walker = Point & { yaw: number; seated: boolean }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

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
  roll = 0
  rolling = false
  side = 0
  zone: Zone = 'head'
  joy = 0
  pet = 0
  look = 0
  tilt = 0

  call() {
    this.rolling = this.resting = false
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
    if (zone === 'back' || zone === 'rump') this.side = 3
  }

  update(dt: number, player: Walker) {
    this.time += dt
    this.wait -= dt
    this.side -= dt
    this.pet = Math.max(0, this.pet - dt)
    this.joy = Math.max(0, this.joy - dt * 0.17)
    this.tilt = damp(this.tilt, 0, 3, dt)
    const near = distance(this, player)
    if (!this.arriving && (near > 2.1 || near < 0.86)) this.call()
    if (this.wait <= 0 && !this.rolling && !this.arriving) {
      this.resting = !this.resting
      this.wait = this.resting ? 6 : 18
    }
    const forward = player.seated ? 1.025 : 1.29
    const side = player.seated ? 0.105 : 0.15
    const goal = {
      x: player.x + Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side,
      z: player.z - Math.cos(player.yaw) * forward + Math.sin(player.yaw) * side,
    }
    const remaining = distance(this, goal)
    if (remaining < 0.052) this.arriving = false
    this.roll = damp(this.roll, this.rolling && !this.arriving ? 1 : 0, 4.2, dt)
    this.rest = damp(this.rest, this.resting ? 1 : 0, 4, dt)

    const angle = Math.atan2(player.x - this.x, player.z - this.z)
    const walk = this.arriving && this.roll < 0.14 && this.rest < 0.22 && !this.pet
    let yaw = angle - (this.rolling ? 1.36 : this.side > 0 ? 1.15 : 0.72)
    if (walk) {
      yaw = Math.atan2(goal.x - this.x, goal.z - this.z)
      // Approach from the side if the viewer is between Biscuit and the destination.
      const ahead = wrap(yaw - angle)
      if (near < 1.26 && Math.cos(ahead) > 0.02) {
        const tangent = Math.acos(clamp((near - 0.76) * 1.3))
        yaw = angle + (ahead < 0 ? -1 : 1) * Math.max(tangent, Math.abs(ahead))
      }
    }
    this.yaw = wrap(this.yaw + damp(0, wrap(yaw - this.yaw), walk ? 10 : 5.5, dt))
    const speed = walk ? Math.min(remaining * 4, 2.45) * clamp(Math.cos(yaw - this.yaw)) : 0
    this.speed = damp(this.speed, speed, 11, dt)
    if (walk) {
      const step = Math.min(remaining, this.speed * dt)
      this.x += step * Math.sin(this.yaw)
      this.z += step * Math.cos(this.yaw)
      this.step += step * 13.8
    }
    this.look = damp(this.look, walk ? 0 : clamp(wrap(angle - this.yaw), -0.94, 0.94), 6, dt)
    if (distance(this, player) < 0.73) {
      const a = Math.atan2(this.x - player.x, this.z - player.z)
      this.x = player.x + 0.73 * Math.sin(a)
      this.z = player.z + 0.73 * Math.cos(a)
    }
  }
}

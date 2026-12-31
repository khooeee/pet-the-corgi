import { clamp, damp, wrap } from '../math.ts'
import { distance, type Walker } from './biscuit.ts'

export class Walk implements Walker {
  x = 0
  z = 0
  yaw = 0
  pitch = -0.142
  target?: { x: number; z: number }
  keys = new Set<string>()
  stride = 0
  motion = 0
  moving = false

  stop() {
    this.moving = false
    this.target = undefined
    this.keys.clear()
  }
  look(dx: number, dy: number) {
    this.yaw = wrap(this.yaw - dx)
    this.pitch = clamp(this.pitch + dy, -0.8, 0.26)
  }
  go(x: number, z: number) {
    if (distance(this, { x, z }) > 0.08) {
      this.target = { x, z }
    }
  }
  update(dt: number, stationaryDog?: { x: number; z: number }) {
    const pressed = (k: string) => Number(this.keys.has(k))
    const turn = pressed('ArrowRight') - pressed('ArrowLeft')
    if (turn) this.look(-turn * dt * 1.67, 0)
    let f = pressed('KeyW') + pressed('ArrowUp') - pressed('KeyS') - pressed('ArrowDown')
    let r = pressed('KeyD') - pressed('KeyA')
    if (f || r) {
      this.target = undefined
    } else if (this.target) {
      const dir = Math.atan2(this.target.x - this.x, this.z - this.target.z) - this.yaw
      f = Math.cos(dir)
      r = Math.sin(dir)
      if (distance(this, this.target) < 0.065) this.target = undefined
    }
    this.move(f, r, dt * 1.42, stationaryDog)
    this.stride += dt * 9
    this.moving = !!(f || r)
    this.motion = damp(this.motion, this.moving ? 1 : 0, 9, dt)
  }

  move(f: number, r: number, meters: number, stationaryDog?: { x: number; z: number }) {
    const speed = meters / Math.max(1, Math.hypot(f, r))
    const x = this.x, z = this.z
    this.x += speed * (Math.sin(this.yaw) * f + Math.cos(this.yaw) * r)
    this.z += speed * (-Math.cos(this.yaw) * f + Math.sin(this.yaw) * r)
    const radius = Math.hypot(this.x, this.z)
    if (radius > 7.35) {
      this.x *= 7.35 / radius
      this.z *= 7.35 / radius
      this.target = undefined
    }
    // While aiming, the player walks around Biscuit instead of pushing him aside.
    if (stationaryDog && distance(this, stationaryDog) < 0.73) {
      this.x = x
      this.z = z
    }
  }
}

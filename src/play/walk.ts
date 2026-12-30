import { clamp, damp, wrap } from '../math.ts'
import { distance, type Walker } from './biscuit.ts'

export class Walk implements Walker {
  x = 0
  z = 0
  yaw = 0
  pitch = -0.142
  seated = false
  target?: { x: number; z: number }
  keys = new Set<string>()
  height = 0.48
  stride = 0
  motion = 0
  get moving() {
    return !!this.target || this.keys.size > 0
  }

  sit() {
    this.seated = !this.seated
    this.stop()
  }
  stop() {
    this.target = undefined
    this.keys.clear()
  }
  look(dx: number, dy: number) {
    this.yaw = wrap(this.yaw - dx)
    this.pitch = clamp(this.pitch + dy, -0.8, 0.26)
  }
  go(x: number, z: number) {
    if (distance(this, { x, z }) > 0.08) {
      this.seated = false
      this.target = { x, z }
    }
  }
  update(dt: number) {
    const pressed = (k: string) => Number(this.keys.has(k))
    const turn = pressed('ArrowRight') - pressed('ArrowLeft')
    if (turn) this.look(-turn * dt * 1.67, 0)
    let f = pressed('KeyW') + pressed('ArrowUp') - pressed('KeyS') - pressed('ArrowDown')
    let r = pressed('KeyD') - pressed('KeyA')
    if (f || r) {
      this.target = undefined
      this.seated = false
    } else if (this.target) {
      const dir = Math.atan2(this.target.x - this.x, this.z - this.target.z) - this.yaw
      f = Math.cos(dir)
      r = Math.sin(dir)
      if (distance(this, this.target) < 0.065) this.target = undefined
    }
    const speed = (dt * 1.42) / Math.max(1, Math.hypot(f, r))
    this.x += speed * (Math.sin(this.yaw) * f + Math.cos(this.yaw) * r)
    this.z += speed * (-Math.cos(this.yaw) * f + Math.sin(this.yaw) * r)
    const radius = Math.hypot(this.x, this.z)
    if (radius > 7.35) {
      this.x *= 7.35 / radius
      this.z *= 7.35 / radius
      this.target = undefined
    }
    this.stride += dt * 9
    this.motion = damp(this.motion, f || r ? 1 : 0, 9, dt)
    this.height = damp(this.height, this.seated ? 0.346 : 0.48, 5, dt)
  }
}

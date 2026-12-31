import type { Zone } from '../dog/pelt.ts'
import { clamp, damp } from '../math.ts'

export class Petting {
  private zone: Zone = 'head'
  private direction = 1
  private remaining = 0
  private progress = 0
  private excitement = 0
  held = false
  joy = 0
  tilt = 0
  ear = 0
  back = 0
  rump = 0
  belly = 0

  get active() {
    return this.remaining > 0
  }

  get relaxed() {
    return this.progress ** 2 * (3 - 2 * this.progress)
  }

  stroke(zone: Zone, amount: number, direction: number) {
    this.zone = zone
    this.direction = direction
    this.remaining = 1
    this.excitement = clamp(this.excitement + amount)
  }

  release() {
    this.held = false
    this.remaining = 0
  }

  update(dt: number) {
    // A tap lasts long enough to settle in. More strokes extend the same response.
    if (!this.held) this.remaining = Math.max(0, this.remaining - dt)
    this.progress = clamp(this.progress + dt * (this.active ? 1.55 : -0.85))
    this.excitement = Math.max(0, this.excitement - dt * 0.17)
    this.joy = damp(this.joy, this.excitement, 3, dt)

    // Blend across the edges of the ears, head and back as the hand moves.
    const strength = this.relaxed
    const weight = (zone: Zone) => (this.zone === zone ? strength : 0)
    const tilt = this.direction * (0.19 * weight('ear') + 0.085 * weight('head'))
    this.tilt = damp(this.tilt, tilt, 6, dt)
    this.ear = damp(this.ear, weight('ear'), 6, dt)
    this.back = damp(this.back, weight('back') + weight('rump'), 5, dt)
    this.rump = damp(this.rump, weight('rump'), 5, dt)
    this.belly = damp(this.belly, weight('belly'), 5, dt)
  }
}

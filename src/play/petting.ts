import type { Zone } from '../dog/pelt.ts'
import { clamp, damp } from '../math.ts'

const patsToClose = 5
const patWindow = 2.5

export class Petting {
  private zone: Zone = 'head'
  private direction = 1
  private touchTimeLeft = 0
  private progress = 0
  private excitement = 0
  private pats = 0
  private patTimeLeft = 0
  private lids = 0
  held = false
  joy = 0
  tilt = 0
  ear = 0
  back = 0
  rump = 0
  belly = 0

  get active() {
    return this.touchTimeLeft > 0 || this.pats >= patsToClose
  }

  get relaxed() {
    return this.progress ** 2 * (3 - 2 * this.progress)
  }

  get eyesClosed() {
    return this.lids ** 2 * (3 - 2 * this.lids)
  }

  countPat() {
    this.pats = Math.min(this.pats + 1, patsToClose)
    this.patTimeLeft = patWindow
  }

  stroke(zone: Zone, amount: number, direction: number) {
    this.zone = zone
    this.direction = direction
    this.touchTimeLeft = 1
    this.excitement = clamp(this.excitement + amount)
  }

  release() {
    this.held = false
    this.touchTimeLeft = 0
    this.pats = 0
    this.patTimeLeft = 0
  }

  update(dt: number, settledDown: boolean) {
    // A held press can sustain closed eyes, but only separate pats count.
    if (!this.held || this.pats < patsToClose) this.patTimeLeft = Math.max(0, this.patTimeLeft - dt)
    if (!settledDown || !this.patTimeLeft) this.pats = 0
    const openingRate = settledDown ? 0.85 : 3
    this.lids = clamp(this.lids + dt * (this.pats >= patsToClose ? 0.55 : -openingRate))

    // A tap lasts long enough to settle in. More strokes extend the same response.
    if (!this.held) this.touchTimeLeft = Math.max(0, this.touchTimeLeft - dt)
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

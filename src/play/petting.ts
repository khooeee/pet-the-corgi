import type { Zone } from '../dog/pelt.ts'
import { clamp, damp } from '../math.ts'

const patsToClose = 12
const patWindow = 2.5
const closeSeconds = 4

export class Petting {
  private zone: Zone = 'head'
  private direction = 1
  private touchTimeLeft = 0
  private progress = 0
  private excitement = 0
  private pats = 0
  private patTimeLeft = 0
  private lids = 0
  private guardTime = 0
  private tension = 0
  private side = 0
  private protectEye = false
  flinch = 0
  turn = 0
  squint = 0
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

  get growl() {
    return this.tension ** 2 * (3 - 2 * this.tension)
  }

  countPat() {
    this.pats = Math.min(this.pats + 1, patsToClose)
    this.patTimeLeft = this.pats === patsToClose ? closeSeconds + 1 : patWindow
  }

  pullAway(spot: 'eye' | 'snout', x: number) {
    this.release()
    this.excitement = 0
    this.guardTime = 0.55
    this.side = x < -0.005 ? 1 : -1
    this.protectEye = spot === 'eye'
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
    this.guardTime = Math.max(0, this.guardTime - dt)
    const guarding = this.guardTime > 0
    this.tension = clamp(this.tension + dt * (guarding ? 5 : -1.8))
    this.flinch = damp(this.flinch, guarding ? 1 : 0, guarding ? 12 : 5, dt)
    this.turn = damp(this.turn, guarding ? this.side : 0, guarding ? 8 : 5, dt)
    this.squint = damp(this.squint, this.protectEye && this.guardTime > 0.38 ? 0.8 : 0, 18, dt)

    // A held press can sustain closed eyes, but only separate pats count.
    if (!this.held || this.pats < patsToClose) this.patTimeLeft = Math.max(0, this.patTimeLeft - dt)
    if (!settledDown || !this.patTimeLeft) this.pats = 0
    const openingRate = settledDown && !guarding ? 0.85 : 3
    this.lids = clamp(this.lids + dt * (this.pats >= patsToClose ? 1 / closeSeconds : -openingRate))

    // A tap lasts long enough to settle in. More strokes extend the same response.
    if (!this.held) this.touchTimeLeft = Math.max(0, this.touchTimeLeft - dt)
    this.progress = clamp(this.progress + dt * (guarding ? -3 : this.active ? 1.55 : -0.85))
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

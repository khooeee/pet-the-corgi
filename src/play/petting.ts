import type { Zone } from '../dog/pelt.ts'
import { clamp, damp } from '../math.ts'

const rubToClose = 2.7 // about 900 pixels of stroking across the coat
const rubWindow = 2.5
const closeSeconds = 4

export class Petting {
  private zone: Zone = 'head'
  private direction = 1
  private touchTimeLeft = 0
  private progress = 0
  private excitement = 0
  private rubbed = 0
  private rubTimeLeft = 0
  private lids = 0
  private guardTime = 0
  private tension = 0
  private blinkTime = 0
  private blinkSide = 0
  private tagVelocity = 0
  tagSwing = 0
  flinch = 0
  squint = 0
  held = false
  joy = 0
  tilt = 0
  ear = 0
  back = 0
  rump = 0
  belly = 0

  private get drowsy() {
    return this.rubbed >= rubToClose
  }

  get active() {
    return this.touchTimeLeft > 0 || this.drowsy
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

  rub(amount: number) {
    // Accumulate movement, not the number of pointer events or presses.
    if (amount <= 0) return
    this.rubbed = Math.min(this.rubbed + amount, rubToClose)
    this.rubTimeLeft = this.drowsy ? closeSeconds + 1 : rubWindow
  }

  blink(x: number) {
    this.release()
    this.blinkSide = Math.sign(x)
    this.blinkTime = 0.2
  }

  wink(side: number) {
    return side === this.blinkSide ? this.squint : 0
  }

  tapTag(x: number) {
    this.tagVelocity = clamp(this.tagVelocity + (x < 0 ? 6 : -6), -8, 8)
  }

  warn() {
    this.release()
    this.excitement = 0
    this.guardTime = 0.55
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
    this.rubbed = 0
    this.rubTimeLeft = 0
  }

  update(dt: number, settledDown: boolean) {
    this.guardTime = Math.max(0, this.guardTime - dt)
    const guarding = this.guardTime > 0
    this.tension = clamp(this.tension + dt * (guarding ? 5 : -1.8))
    this.flinch = damp(this.flinch, guarding ? 1 : 0, guarding ? 12 : 5, dt)
    this.blinkTime = Math.max(0, this.blinkTime - dt)
    this.squint = damp(this.squint, this.blinkTime ? 1 : 0, 22, dt)

    // Damped pendulum, rotated about the collar loop. A second tap adds
    // momentum without snapping the tag back to its starting position.
    const decay = Math.exp(-3.9 * dt), angle = 17 * dt
    const x = this.tagSwing, v = this.tagVelocity / 17
    this.tagSwing = decay * (x * Math.cos(angle) + v * Math.sin(angle))
    this.tagVelocity = 17 * decay * (v * Math.cos(angle) - x * Math.sin(angle))

    // Let brief pauses between strokes count as part of the same rub.
    this.rubTimeLeft = Math.max(0, this.rubTimeLeft - dt)
    if (!settledDown || !this.rubTimeLeft) this.rubbed = 0
    const openingRate = settledDown && !guarding ? 0.85 : 3
    this.lids = clamp(this.lids + dt * (this.drowsy ? 1 / closeSeconds : -openingRate))

    // A tap lasts long enough to settle in. More strokes extend the same response.
    if (!this.held) this.touchTimeLeft = Math.max(0, this.touchTimeLeft - dt)
    this.progress = clamp(this.progress + dt * (this.active && !guarding ? 1.55 : -0.85))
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

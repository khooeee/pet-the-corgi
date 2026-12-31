import { MathUtils } from 'three'
import type { Biscuit } from './biscuit.ts'

const { smoothstep, degToRad } = MathUtils

// Count only quiet moments. Waiting for a throw catches his attention sooner.
export class Curiosity {
  private wait = 4.1 + Math.random() * 2.5
  private time = 0
  private first = 0
  private second = 0
  private hold = 0
  private finish = 0
  private interrupt = 0
  private aiming = false
  focus = 0
  tilt = 0
  ears = 0

  update(dt: number, dog: Biscuit) {
    const { pet, fetch } = dog
    // A warning changes his expression, not the pose he was holding.
    if (pet.flinch > 0.01 && dog.settled) return
    const upright = !dog.roll && !dog.sploot && !dog.resting && dog.rest < 0.05
    const watching = upright && !pet.active && dog.pawSpeed < 0.08 &&
      (dog.settled || (fetch.aiming && !dog.sit))
    if (!this.finish) {
      if (!watching) return
      this.wait -= dt * (fetch.aiming ? 3 : fetch.expectant ? 2 : 1)
      if (this.wait > 0 || (!fetch.aiming && !fetch.expectant && dog.sniff > 0.2)) return
      const side = Math.random() < 0.5 ? -1 : 1
      this.first = side * degToRad(15 + 10 * Math.random())
      this.second = Math.random() < 0.25 ? -side * degToRad(15 + 7 * Math.random()) : 0
      this.hold = 1.55 + 2 * Math.random()
      this.finish = this.hold + (this.second ? 1.65 + Math.random() : 0)
      this.aiming = fetch.aiming
      this.time = this.interrupt = 0
      this.wait = 11 + 10 * Math.random()
    }

    this.time += dt
    const t = this.time
    if (!watching || this.aiming !== fetch.aiming || this.interrupt) this.interrupt += dt
    const attentive = 1 - smoothstep(this.interrupt, 0, 0.34)
    const perk = smoothstep(t, 0, 0.23) * (1 - smoothstep(t - this.finish, 0.15, 0.75))
    this.ears = perk * attentive
    this.focus = this.aiming ? 0 : this.ears
    // Ears first, a short pause, then a tilt and a slower return to level.
    const lean = this.first * smoothstep(t, 0.15, 0.55)
    const angle = this.second ? MathUtils.lerp(lean, this.second, smoothstep(t - this.hold, 0, 0.65)) : lean
    this.tilt = angle * (1 - smoothstep(t - this.finish, 0, 0.62)) * attentive
    if (!attentive || t >= this.finish + 0.75) this.finish = 0
  }
}

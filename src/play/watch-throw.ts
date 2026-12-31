import { clamp, damp, wrap } from '../math.ts'
import type { Biscuit, Walker } from './biscuit.ts'
import { StepTurn } from './step-turn.ts'

const stance = 1.405 // almost broadside, with the chest turned slightly towards the hand
const neckLimit = 1.29

export class WatchThrow {
  private hurrying = true
  private side = 0
  private reverse = false
  private adjustingDepth = false
  private backed = 0
  sidestep = 0
  rockBack = 0
  turn?: StepTurn

  move(dog: Biscuit, player: Walker, dt: number) {
    const ball = dog.fetch.path.start
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw)
    // Stand far enough to one side that the head can face the held ball
    // without having to turn through a right angle at the neck.
    const across = (ball.x - dog.x) * cos + (ball.z - dog.z) * sin
    const depth = (dog.x - player.x) * sin - (dog.z - player.z) * cos
    this.side ||= Math.sign(across) || Math.sign(Math.sin(dog.yaw + player.yaw)) || 1
    const near = Math.hypot(dog.x - player.x, dog.z - player.z)
    if (this.turn?.done || near < 0.95) this.turn = undefined
    // Wait for the hand to pass behind him before committing to a turn.
    // After several backing steps he's readier to change shoulders.
    const passed = across * this.side < (this.backed > 0.8 ? -0.15 : -0.33)
    if (!this.turn && near > 1.05 && passed) {
      this.hurrying = false
      this.side *= -1
      this.reverse = false
      this.backed = 0
      const angle = wrap(this.side * stance - player.yaw - dog.yaw)
      if (depth > 0.9 && Math.abs(angle) > 1) {
        this.sidestep = 0
        this.turn = new StepTurn(dog, angle)
      }
    }
    const step = this.turn?.move(dog, dt) ?? this.walk(dog, player, dt, across, 1.33 - depth, near)
    if (this.turn) this.rockBack = this.turn.rockBack
    this.watchBall(dog, dt)
    return step
  }

  private watchBall(dog: Biscuit, dt: number) {
    const ball = dog.fetch.path.start
    // Sight from the base of the skull, not the middle of the body. When
    // the hand passes behind him, let his feet catch up before looking back.
    const dx = ball.x - dog.x, dz = ball.z - dog.z
    const lateral = dx * Math.cos(dog.yaw) - dz * Math.sin(dog.yaw)
    const forward = dx * Math.sin(dog.yaw) + dz * Math.cos(dog.yaw) - 0.256
    let gaze = Math.atan2(lateral, forward)
    if (Math.abs(gaze) > 2.7 && dog.look * gaze < 0) gaze = -gaze
    const target = clamp(gaze, -neckLimit, neckLimit)
    // Counter the quicker shoulder sweep without turning farther at the neck.
    const limit = Math.max(this.hurrying ? 7 : 4.6, 1.65 * Math.abs(dog.turnSpeed)) * dt
    const response = this.turn ? 64 : this.hurrying ? 36 : 26
    dog.look += clamp(damp(0, target - dog.look, response, dt), -limit, limit)
  }

  private walk(dog: Biscuit, player: Walker, dt: number, across: number, depthGap: number, near: number) {
    // Let his head absorb small changes in depth. Once he starts moving,
    // leave room to settle without immediately needing another correction.
    this.adjustingDepth = Math.abs(depthGap) > (this.adjustingDepth ? 0.07 : 0.19)
    const ahead = this.adjustingDepth ? depthGap : 0
    const right = across - this.side * 0.44
    const gap = Math.hypot(right, ahead)
    const walking = gap > 0.04
    const yielding = clamp((this.backed - 0.6) / 0.3)
    let heading = this.side * stance - player.yaw
    if (ahead) {
      let travel = Math.atan2(right, -ahead) - player.yaw
      // Walk around the thrower rather than through them after a fast pan.
      const viewer = Math.atan2(player.x - dog.x, player.z - dog.z)
      const angle = wrap(travel - viewer)
      if (near < 1.4 && near * Math.cos(angle) < gap) {
        const tangent = Math.asin(0.76 / Math.max(0.76, near))
        if (Math.abs(angle) < tangent) travel = viewer + (Math.sign(angle) || this.side) * tangent
      }
      // On longer approaches or retreats, favour facing the thrower.
      const along = Math.cos(travel - dog.yaw) + 0.7 * Math.cos(travel - viewer)
      if (gap > 1 || along > 0.24) this.reverse = false
      else if (along < -0.24) this.reverse = true
      heading = travel + (this.reverse ? Math.PI : 0)
    } else if (walking) {
      this.reverse = this.side * right < 0
      // As he exhausts his backing steps, let the shoulders follow the
      // hand inward so his neck isn't at full stretch waiting for the turn.
      const inward = clamp(0.36 - this.side * across, 0, 0.52)
      heading -= this.side * yielding * inward * 1.35
    }
    const error = wrap(heading - dog.yaw)
    // Hurry on the first cue or when left behind. Keep that pace until
    // he's back in position so he doesn't alternate running and walking.
    if (near > 2.1) this.hurrying = true
    else if (gap < 0.1 && Math.abs(error) < 0.08 && dog.pawSpeed < dog.walkSpeed) this.hurrying = false
    // Gather over the back legs for a big change of direction, not for
    // the small adjustments that keep the ball in view.
    const quick = this.hurrying ? 2.1 : 1
    const turn = this.hurrying ? 1.8 : clamp(4 * Math.abs(error), 1, 1.8)
    this.rockBack = clamp((Math.abs(error) - 0.55) / 0.85) * (1 - clamp(dog.speed / 1.4))
    dog.turnSpeed = damp(dog.turnSpeed, turn * clamp(6 * error, -2.45, 2.45), 16, dt)
    dog.yaw = wrap(dog.yaw + dog.turnSpeed * dt)
    // Ease off instead of trying to match a long walk in reverse. If the
    // player stops short of passing him, he can still finish the step.
    const backPace = 0.45 - 0.32 * yielding
    // Run only nose-first, braking to a trot before the final short steps.
    const forward = this.hurrying ? clamp(gap * 3.2, 1.35, 2.65) : dog.walkSpeed
    const pace = this.reverse ? -backPace * quick : forward
    const line = clamp(Math.cos(error))
    const speed = walking ? pace * clamp(gap * 7) * (this.hurrying && !this.reverse ? line ** 4 : line) : 0
    // Build up to a run over a few strides, but brake promptly on arrival.
    const response = speed > 1.4 ? 9 : 9 * quick
    dog.speed = damp(dog.speed, speed, walking ? response : 18, dt)
    // Take slightly diagonal steps around a slow pan. Otherwise backing up
    // carries him away from the hand until he has to turn to correct it.
    const width = ahead ? 0 : Math.min(0.21 * quick, Math.abs(dog.speed) * 0.64)
    this.sidestep = damp(this.sidestep, this.side * clamp(depthGap * 3 * quick, -width, width), 10 * quick, dt)
    const step = dog.speed * dt, shift = this.sidestep * dt
    const x = dog.x + step * Math.sin(dog.yaw) + shift * Math.cos(dog.yaw)
    const z = dog.z + step * Math.cos(dog.yaw) - shift * Math.sin(dog.yaw)
    if (Math.hypot(x - player.x, z - player.z) < 0.73) {
      dog.speed = this.sidestep = 0
      return 0
    }
    dog.x = x
    dog.z = z
    this.backed = !ahead && dog.speed < -0.06 ? this.backed - step : 0
    return Math.hypot(step, shift)
  }
}

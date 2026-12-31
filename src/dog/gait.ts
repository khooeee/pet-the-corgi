import { MathUtils, Vector3 } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from '../play/biscuit.ts'
import type { Model } from './model.ts'

const target = new Vector3()
const up = new Vector3(0, 1, 0)

export function walkLeg(rig: Model, leg: Model['legs'][number], dog: Biscuit, amount: number, pitch: number) {
  const { hip, shin, foot, front, s, anchor } = leg
  // A walk has four beats, a trot pairs diagonals, and a gallop gathers
  // the hind pair for a push followed by a reach with both forepaws.
  const { trot, sprint } = dog
  const { skid, bend: dip } = dog.fetch
  const brace = (front ? skid?.brace : skid?.rear) ?? 0
  const bank = Math.abs(skid?.bank ?? 0)
  const side = s > 0 ? 0.5 - 0.39 * sprint : 0
  const lead = front ? 0.75 - 0.25 * trot : 0
  const phase = (dog.step + side + lead) % 1
  const stance = 0.56 - 0.12 * trot - 0.18 * sprint
  const swing = clamp((phase - stance) / (1 - stance))
  const reach = swing * swing * (3 - 2 * swing)
  const arc = Math.sin(Math.PI * swing) ** 2
  // A few short backwards steps can be much slower than a normal walk.
  // Match the stride to their actual speed so the paws don't skate.
  const pace = Math.max(dog.fetch.aiming ? 0.32 : dog.walkSpeed, dog.pawSpeed)
  const forward = dog.speed / pace
  const time = (stance / 2 - phase + reach) * dog.stride / pace
  const restZ = anchor.z + shin.position.z * hip.scale.z
  // The back paw trails at peak lift and catches up before it touches down.
  const lift = arc * amount * (1 - brace) * (front ? 1 - 0.85 * dip : 1)
  const trail = front ? 0 : (0.027 - 0.014 * sprint) * arc * forward
  const height = 0.033 + 0.015 * trot + 0.015 * sprint
  // Spread the forepaws under the lowering chest. They catch first on a
  // skid, with the hind pair gathering under the hips a beat later.
  const extension = MathUtils.lerp(time * dog.speed - trail, front ? 0.042 : 0.06, brace)
  const spread = front ? 0.016 * dip + 0.014 * brace : 0.012 * brace
  target.set(anchor.x + s * spread, 0.018 + height * lift, restZ + extension)
  const turn = time * dog.turnSpeed * (1 - brace) * (1 - 0.48 * bank)
  // Keep each paw on its own side during tight turns.
  const arcLimit = front ? 0.23 : 0.13
  const tight = skid || dog.fetch.tightTurn
  target.applyAxisAngle(up, tight ? arcLimit * Math.tanh(turn / arcLimit) : turn)
  // Follow a gently curving walk without sliding the planted paws sideways.
  if (dog.fetch.watch) target.x = s * clamp(s * (target.x + time * dog.fetch.watch.sidestep), 0.031, 0.155)
  const pivot = dog.fetch.stepTurn
  if (pivot) foot.rotation.y += pivot.paw(target, front, s, restZ)
  const toeLift = pivot ? clamp((target.y - 0.018) / height) : lift
  rig.body.worldToLocal(rig.root.localToWorld(target))

  // Let the shoulders glide, but keep the hips under the rump as the back paws swing forward.
  hip.position.x -= s * 0.017 * amount
  hip.position.z += front ? (target.z - restZ) * (0.25 + 0.26 * dip) : -0.015 * forward
  target.sub(hip.position)

  // Elbows bend back and knees bend forward. Aim the folded leg at the paw,
  // accounting for the different proportions of the front and hind legs.
  const span = target.length()
  const tuck = 1 - MathUtils.smoothstep(span, 0.17, front ? 0.25 : 0.27)
  const gather = sprint * MathUtils.smoothstep(0.17 - span, 0, 0.035)
  // Fold a little deeper under load so the haunches stay under the coat.
  const compress = Math.min(1, brace + bank + (front ? dip : 0)) * MathUtils.smoothstep(0.17 - span, 0, 0.055)
  const fold = front ? -0.16 - 1.33 * tuck - 0.36 * (gather + compress) : 0.76 + 1.36 * tuck + 0.44 * compress
  // The hind legs still need to fold while his weight rocks back, even
  // when the backing step has stopped and his forward speed is zero.
  const load = Math.max(amount, front ? dip : dog.rockBack)
  const bend = fold * (1 - (1 - load) ** 3)
  const y = shin.position.y + foot.position.y * Math.cos(bend)
  const z = hip.scale.z * (shin.position.z + foot.position.y * Math.sin(bend))
  const out = Math.atan2(target.x, -target.y)
  const angle = Math.atan2(-target.z, Math.hypot(target.x, target.y)) - Math.atan2(-z, -y)
  hip.rotation.set(angle, 0, out, 'ZXY')
  shin.rotation.x = bend
  foot.rotation.x = -angle - bend - pitch + (0.14 + 0.19 * sprint) * toeLift
  foot.rotation.z = -out

  // Absorb the remaining reach and body bob along the leg while the foot is planted.
  hip.position.addScaledVector(target, 1 - Math.hypot(y, z) / span)
}

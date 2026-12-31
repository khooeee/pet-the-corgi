import { MathUtils, Vector3 } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from '../play/biscuit.ts'
import type { Model } from './model.ts'

const target = new Vector3()
const up = new Vector3(0, 1, 0)

export function walkLeg(rig: Model, leg: Model['legs'][number], dog: Biscuit, amount: number) {
  const { hip, shin, foot, front, s, anchor } = leg
  // Each hind foot leads the forefoot on its side by a quarter stride.
  const phase = (dog.step + (s > 0 ? 0.5 : 0) + (front ? 0.75 : 0)) % 1
  const swing = clamp((phase - 0.56) / 0.44)
  const reach = swing * swing * (3 - 2 * swing)
  const arc = Math.sin(Math.PI * swing) ** 2
  const pace = Math.max(dog.walkSpeed, dog.pawSpeed)
  const forward = dog.speed / pace
  const time = (0.28 - phase + reach) * dog.stride / pace
  const restZ = anchor.z + shin.position.z * hip.scale.z
  // The back paw trails at peak lift and catches up before it touches down.
  const lift = arc * amount
  const trail = front ? 0 : 0.027 * arc * forward
  target.set(anchor.x, 0.018 + 0.033 * lift, restZ + time * dog.speed - trail)
  target.applyAxisAngle(up, time * dog.turnSpeed)
  rig.body.worldToLocal(rig.root.localToWorld(target))

  // Let the shoulders glide, but keep the hips under the rump as the back paws swing forward.
  hip.position.x -= s * 0.017 * amount
  hip.position.z += front ? (target.z - restZ) * 0.25 : -0.015 * forward
  target.sub(hip.position)

  // Elbows bend back and knees bend forward. Aim the folded leg at the paw,
  // accounting for the different proportions of the front and hind legs.
  const span = target.length()
  const tuck = 1 - MathUtils.smoothstep(span, 0.17, front ? 0.25 : 0.27)
  const bend = (front ? -0.16 - 1.33 * tuck : 0.76 + 1.36 * tuck) * (1 - (1 - amount) ** 3)
  const y = shin.position.y + foot.position.y * Math.cos(bend)
  const z = hip.scale.z * (shin.position.z + foot.position.y * Math.sin(bend))
  const out = Math.atan2(target.x, -target.y)
  const pitch = Math.atan2(-target.z, Math.hypot(target.x, target.y)) - Math.atan2(-z, -y)
  hip.rotation.set(pitch, 0, out, 'ZXY')
  shin.rotation.x = bend
  foot.rotation.x = -pitch - bend + 0.14 * lift
  foot.rotation.z = -out

  // Absorb the remaining reach and body bob along the leg while the foot is planted.
  hip.position.addScaledVector(target, 1 - Math.hypot(y, z) / span)
}

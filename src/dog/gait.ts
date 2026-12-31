import { Vector3 } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from '../play/biscuit.ts'
import type { Model } from './model.ts'

const target = new Vector3()
const paw = new Vector3()
const up = new Vector3(0, 1, 0)

export function walkLeg(rig: Model, leg: Model['legs'][number], dog: Biscuit, amount: number) {
  const { hip, shin, foot, front, s, anchor } = leg
  // Each hind foot leads the forefoot on its side by a quarter stride.
  const phase = (dog.step + (s > 0 ? 0.5 : 0) + (front ? 0.75 : 0)) % 1
  const swing = clamp((phase - 0.56) / 0.44)
  const reach = swing * swing * (3 - 2 * swing)
  const lift = Math.sin(Math.PI * swing) ** 2 * amount
  const pace = Math.max(dog.walkSpeed, dog.pawSpeed)
  const time = (0.28 - phase + reach) * dog.stride / pace
  const restZ = anchor.z + shin.position.z * hip.scale.z
  target.set(anchor.x, 0.018 + 0.048 * lift, restZ + time * dog.speed)
  target.applyAxisAngle(up, time * dog.turnSpeed)
  const flex = (front ? 0.36 : -0.38) * lift
  hip.rotation.x = -Math.atan2(target.z - restZ, 0.2) + flex
  hip.rotation.z = Math.atan2(target.x - anchor.x, 0.23)
  shin.rotation.x = -2 * flex
  foot.rotation.x = -hip.rotation.x - shin.rotation.x + 0.22 * lift

  // Match the backward sweep to the ground and absorb the body's bob at the shoulder or hip.
  rig.body.worldToLocal(rig.root.localToWorld(target))
  rig.body.worldToLocal(foot.getWorldPosition(paw))
  hip.position.add(target.sub(paw))
}

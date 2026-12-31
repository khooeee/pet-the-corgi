import { MathUtils } from 'three'
import type { Model } from './model.ts'

const { smoothstep } = MathUtils

export function rollOver(progress: number, grounded = false) {
  // The chest goes down first. Measure the pitch between the shoulders and hips.
  const stretch = grounded ? 1 - smoothstep(progress, 0, 0.34) : 0
  const fore = grounded ? 1 : smoothstep(progress, 0, 0.29)
  const hind = grounded ? 1 : smoothstep(progress, 0.045, 0.36)
  const pitch = (0.1 * (fore ** 2 - hind ** 2)) / 0.48
  const roll = grounded ? smoothstep(progress, 0.2, 1) : progress ** 2 * (1.5 - 0.5 * progress)
  const angle = 2.32 * roll
  const side = Math.sin(Math.PI * roll)
  // The flank compresses under his weight before his back takes over.
  const drop = 0.1 * hind ** 2 + 0.28 * pitch + 0.006 * side ** 2 - 0.014 * smoothstep(roll, 0.7, 1)
  // Roll over the rounded flank. The distance on the ground is radius times angle.
  const travel = 0.155 * angle
  const tuck = 0.3 * Math.sin(Math.min(Math.PI, angle * 2))

  function poseLeg(leg: Model['legs'][number], t: number, bellyRub: number) {
    const { s, hip, shin, foot, front } = leg
    // Let the upper paws lift first while the lower pair support the chest and hips.
    const free = s > 0 ? smoothstep(roll, 0.16, 0.68) : smoothstep(roll, 0.57, 1)
    const fold = (front ? fore : hind) * (1 - free)
    const reflex = front ? 0 : bellyRub * 0.14 * Math.sin(t * 5 + s)
    const paddle = (1 - 0.7 * bellyRub) * 0.19 * Math.sin(t * 7.2 + s * 1.8 + (front ? 0 : Math.PI))
    const kick = free * (0.42 + paddle + reflex)
    hip.rotation.x += front ? kick - 0.94 * fold : -kick - 1.33 * fold
    hip.rotation.z += s * 0.29 * free + (s < 0 ? tuck : 0)
    shin.rotation.x += 0.63 * free + (front ? 0 : 2.24 * fold)
    foot.rotation.x = -hip.rotation.x - shin.rotation.x + 0.82 * free
    if (!front) hip.position.y += fold * (0.045 - 0.026 * fold)
    if (s < 0) {
      // Flex the supporting shoulder and draw the lower knee up under the flank.
      const support = grounded ? smoothstep(roll, 0, 0.15) : hind
      hip.position.y += front ? 0.24 * pitch : 0.055 * support * (1 - smoothstep(roll, 0.4, 0.64))
    }
    if (stretch) {
      // Draw the heels through a shallow arc while the forepaws stay forward.
      hip.rotation.x += stretch * ((front ? -0.96 : 1) - hip.rotation.x)
      shin.rotation.x *= 1 - stretch
      foot.rotation.x += stretch ** 2 * ((front ? 0.96 : 1.2) - foot.rotation.x)
      hip.position.y += stretch * (leg.anchor.y - hip.position.y)
    }
    if (grounded && !front) {
      const foldHeel = 2.6 * stretch * (1 - stretch)
      shin.rotation.x += foldHeel
      foot.rotation.x -= foldHeel
      const clearance = 0.018 * (1 - smoothstep(roll, 0, 0.22))
      hip.position.y += (0.08 * stretch + clearance) * (1 - stretch)
    }
  }
  return { fore: fore - stretch, pitch, roll, angle, side, drop, travel, stretch, poseLeg }
}

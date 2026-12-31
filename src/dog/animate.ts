import { Vector3 } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from '../play/biscuit.ts'
import type { Model } from './model.ts'
import { rollOver } from './roll.ts'

const pitchAxis = new Vector3(1, 0, 0)

export function pose(rig: Model, dog: Biscuit) {
  const { root, body, face, legs, tail } = rig
  const { step, sit, sploot, rest, pet, smile } = dog
  const { relaxed, joy } = pet
  const { fore, pitch, roll, angle, side, drop, travel, poseLeg } = rollOver(dog.roll)
  const t = dog.time
  const run = clamp(dog.speed / 1.42)
  const hop = 0.68 * run * Math.sin(step * 2 - 0.5)
  const breath = Math.sin(t * 3.3 + joy * Math.sin(t * 4))
  const upright = 1 - sit - dog.roll - sploot
  const lean = upright * (-0.038 * pet.back + 0.023 * pet.rump * Math.sin(4.2 * t))
  const sleepy = rest * (0.96 + 0.04 * breath)
  root.position.set(dog.x, 0, dog.z)
  root.rotation.y = dog.yaw
  root.translateX(-travel)
  const haunch = 0.47 * sit
  // Lean into back scratches around the line of the paws.
  body.position.x = -0.258 * lean
  // Let the paws slide out before lowering the chest to the grass.
  body.position.y = 0.258 + 0.011 * hop - drop - 0.103 * sploot ** 2 + 0.002 * breath
  body.rotation.set(
    -haunch - 0.05 * hop + 0.032 * sploot + pitch,
    0,
    angle + lean + 0.036 * run * Math.cos(step),
    'ZXY',
  )
  body.scale.x = 1 + 0.014 * breath
  const wag = clamp(0.16 + 0.5 * joy + 0.58 * run + 0.19 * Math.sin(t * 1.43)) * (1 - rest)
  const swish = (1 - relaxed) * Math.sin(t * 10.8 + 2 * Math.sin(t * 2.3)) + relaxed * Math.sin(5.4 * t)
  tail.rotation.y = (1 - 0.8 * sit) * wag * swish
  tail.rotation.x = 0.18 + 0.18 * wag * Math.cos(t * 9) * (1 - 0.7 * relaxed)
  rig.tag.rotation.z = -0.14 - 0.22 * run * Math.sin(step) - 0.19 * roll + 0.035 * relaxed * Math.sin(4 * t)
  rig.tag.rotation.x = -0.28 + haunch - 0.18 * run * Math.sin(2 * step)
  // Reach back at the hip before pointing the toes to keep them skimming the grass.
  const reach = sploot + 0.8 * sploot ** 2 * (1 - sploot)
  const point = 2.2 * sploot ** 1.6
  for (const leg of legs) {
    const { s, hip, shin, foot, front, anchor } = leg
    const cycle = step + (front ? 0 : Math.PI) + (s > 0 ? Math.PI : 0)
    // Flex the lower leg only while the paw swings forward.
    const lift = Math.max(0, -Math.cos(cycle))
    hip.rotation.x = run * (0.5 * Math.sin(cycle) - 0.44 * lift) + (front ? -0.96 * sploot : reach)
    hip.rotation.z = s * 0.22 * sploot
    shin.rotation.x = run * 0.91 * lift
    foot.rotation.x = -hip.rotation.x - shin.rotation.x + (front ? 0 : point)
    hip.position.copy(anchor)
    if (dog.roll) {
      poseLeg(leg, t, pet.belly)
    } else if (sit && front) {
      // Counter the chest rotation so the forepaws stay planted.
      hip.position.applyAxisAngle(pitchAxis, haunch)
      hip.rotation.x += haunch
    } else if (sit) {
      // Fold both hind legs forward as the rump sinks.
      const hock = Math.acos(1 - 0.64 * sit - 0.5 * sit * (1 - sit))
      hip.position.z += s * 0.024 * sit
      hip.position.y += 0.036 * sit
      hip.rotation.x += haunch - 1.1 * sit
      shin.rotation.x += 1.1 * sit - hock
      foot.rotation.x += hock
    }
  }
  const curious =
    (1 - rest) * (0.031 * Math.sin(t * 1.17) + 0.108 * Math.pow(Math.max(0, Math.sin(t * 0.83)), 4))
  const nuzzle = relaxed * (1 - roll)
  const sniff =
    upright *
    (1 - smile) *
    (1 - rest) *
    (1 - relaxed) *
    (1 - run) *
    Math.pow(Math.max(0, Math.cos(t * 0.71 + 1.3)), 12)
  // Extend the neck along the spine as the cheek comes down to the grass.
  face.node.position.x = 0.043 * side ** 2 - 0.025 * roll
  const lower = 0.03 * sploot + 0.038 * rest + 0.055 * fore + 0.131 * roll
  face.node.position.y = 0.19 + 0.009 * hop - lower + 0.009 * nuzzle - 0.04 * sniff + 0.02 * sit
  face.node.position.z = 0.256 + 0.066 * sploot + 0.05 * fore + 0.072 * roll + 0.052 * sit
  face.node.rotation.set(
    -0.024 +
      0.009 * breath -
      0.125 * nuzzle +
      0.25 * sniff +
      0.18 * rest +
      0.03 * hop +
      0.49 * roll +
      0.06 * sit,
    (1 - roll) * (dog.look + 0.12 * pet.back + (1 - rest) * 0.054 * Math.sin(t * 1.29)) - 0.72 * roll,
    (1 - roll) * (curious * (1 - relaxed) + pet.tilt) + 0.52 * roll,
    'ZYX',
  )
  face.node.rotateOnWorldAxis(pitchAxis, haunch)
  const blink = clamp(1 - Math.abs(((t + 0.45 * Math.sin(t * 1.03)) % 3.87) - 3.69) * 10)
  // Let the slow, contented blink finish without an idle blink interrupting it.
  const close = Math.max(blink * (1 - relaxed) ** 4, sleepy, relaxed)
  for (const eye of face.eyes) {
    eye.open.scale.y = (1 - close * 0.93) * (1 - 0.09 * smile)
    eye.open.visible = close < 0.87
    eye.closed.visible = !eye.open.visible
  }
  face.ears.forEach((ear, i) => {
    const s = 2 * i - 1
    const flick = Math.pow(Math.max(0, Math.cos(t * 2.1 + i * 14.3 + 1.21 * Math.sin(t * 0.7 + i))), 19)
    // Fold back the lower ear before it touches the grass, then let both splay out.
    const fold = s < 0 ? 0.62 * side : 0
    const twitch = flick * (1 - relaxed)
    const flatten = 0.095 * hop + 0.21 * twitch + 0.32 * relaxed + 0.2 * pet.ear + 0.39 * rest
    const spread = 0.09 * hop + 0.16 * twitch + 0.18 * relaxed + 0.022 * Math.sin(t * 3 + i)
    ear.rotation.x = -(1 - roll) * flatten - 1.65 * roll - fold
    ear.rotation.z = -s * ((1 - roll) * spread + 0.92 * roll) - fold
  })
  const jaw = (1 - rest) * (0.018 + 0.016 * breath + 0.093 * run + 0.037 * joy)
  face.jaw.rotation.x = jaw + (0.27 + 0.02 * breath - jaw) * smile
  face.grin(smile, breath)
}

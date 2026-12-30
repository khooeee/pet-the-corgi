import { clamp } from '../math.ts'
import type { Biscuit, Walker } from '../play/biscuit.ts'
import type { Model } from './model.ts'

export function pose(rig: Model, dog: Biscuit, player: Walker) {
  const { root, body, face, legs, tail } = rig
  const { step, roll, rest, joy, zone } = dog
  const t = dog.time
  const stroking = clamp(dog.pet * 6)
  const run = clamp(dog.speed / 1.42)
  const hop = run * Math.sin(step * 2 - 0.5)
  const breath = Math.sin(t * 3.3 + joy * Math.sin(t * 4))
  const wiggle = stroking * (zone === 'rump' ? 0.17 : 0.036) * Math.sin(18 * t)
  const bellyRub = zone === 'belly' ? stroking : 0
  const sleepy = rest * (0.96 + 0.04 * breath)
  root.position.set(dog.x, 0, dog.z)
  root.rotation.y = dog.yaw + wiggle
  body.position.y = 0.258 + 0.011 * hop - 0.082 * roll - 0.103 * rest + 0.002 * breath
  body.rotation.set(-0.05 * hop + 0.032 * rest, 0, roll * 2.29 + 0.036 * run * Math.cos(step), 'ZXY')
  body.scale.x = 1 + 0.014 * breath
  const wag = clamp(0.16 + 0.71 * joy + 0.58 * run + 0.19 * Math.sin(t * 1.43)) * (1 - rest)
  tail.rotation.y = wag * Math.sin(t * 12 + 2 * Math.sin(t * 2.5))
  tail.rotation.x = 0.18 + 0.18 * wag * Math.cos(t * 9)
  rig.tag.rotation.z = -0.14 - 0.22 * run * Math.sin(step) - 0.19 * roll + 0.08 * stroking * Math.sin(8 * t)
  rig.tag.rotation.x = -0.28 - 0.18 * run * Math.sin(2 * step)
  for (const { s, hip, shin, foot, front } of legs) {
    const cycle = step + (front ? 0 : Math.PI) + (s > 0 ? Math.PI : 0)
    // Flex the lower leg only while the paw swings forward.
    const lift = Math.max(0, -Math.cos(cycle))
    const reflex = front ? 0 : bellyRub * 0.44 * Math.sin(t * 19 + s)
    const kick = roll * (0.42 + 0.19 * Math.sin(t * 8 + s * 1.8 + (front ? 0 : 3.14)) + reflex)
    const bend = rest * (front ? -0.96 : 1.1)
    hip.rotation.x = run * (0.5 * Math.sin(cycle) - 0.44 * lift) + bend + (front ? 1 : -1) * kick
    hip.rotation.z = s * (0.22 * rest + 0.29 * roll)
    shin.rotation.x = run * 0.91 * lift + roll * 0.63
    foot.rotation.x = -hip.rotation.x - shin.rotation.x + roll * 0.82 + (front ? 0 : rest * 2.2)
  }
  const curious =
    (1 - rest) * (0.031 * Math.sin(t * 1.17) + 0.108 * Math.pow(Math.max(0, Math.sin(t * 0.83)), 4))
  const scratch = zone === 'ear' ? dog.tilt : dog.tilt * 0.29
  const reach = player.seated ? 0.123 : -0.024
  const sniff =
    (1 - roll) * (1 - rest) * (1 - stroking) * (1 - run) * Math.pow(Math.max(0, Math.cos(t * 0.71 + 1.3)), 12)
  face.node.position.x = -0.055 * roll
  face.node.position.y = 0.19 + 0.009 * hop - 0.068 * rest - 0.234 * roll - 0.009 * stroking - 0.04 * sniff
  face.node.position.z = 0.256 + 0.066 * rest + 0.081 * roll
  face.node.rotation.set(
    reach + 0.009 * breath - 0.068 * stroking + 0.25 * sniff + 0.18 * rest + 0.03 * hop + 0.61 * roll,
    dog.look + 0.14 * roll + (1 - rest) * 0.054 * Math.sin(t * 1.29),
    curious + scratch - roll * 1.49,
    'ZYX',
  )
  const blink = clamp(1 - Math.abs(((t + 0.45 * Math.sin(t * 1.03)) % 3.87) - 3.69) * 10)
  const close = clamp(Math.max(blink, sleepy, stroking * (zone === 'ear' ? 1 : 0.42 + joy * 0.74)))
  for (const eye of face.eyes) {
    eye.open.scale.y = 1 - close * 0.93
    eye.open.visible = close < 0.87
    eye.closed.visible = !eye.open.visible
  }
  face.ears.forEach((ear, i) => {
    const s = 2 * i - 1
    const flick = Math.pow(Math.max(0, Math.cos(t * 2.1 + i * 14.3 + 1.21 * Math.sin(t * 0.7 + i))), 19)
    ear.rotation.x = -0.095 * hop - 0.21 * flick - (zone === 'ear' ? 0.75 : 0.39) * stroking - 0.39 * rest
    ear.rotation.z =
      -s * (0.09 * hop + 0.16 * flick + 0.24 * stroking + 0.14 * roll + 0.022 * Math.sin(t * 3 + i))
  })
  face.jaw.rotation.x = (1 - rest) * (0.018 + 0.016 * breath + 0.093 * run + 0.037 * joy)
}

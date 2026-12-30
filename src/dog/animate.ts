import { clamp } from '../math.ts'
import type { Puppy, Walker } from '../play/pack.ts'
import type { Model } from './model.ts'

export function pose(rig: Model, dog: Puppy, t: number, player: Walker) {
  const { root, body, face, legs, tail } = rig
  const { step, roll, rest, joy, zone } = dog
  const phase = t + dog.id * 19
  const stroking = clamp(dog.pet * 6)
  const run = clamp(dog.speed / 1.42)
  const hop = run * Math.sin(step * 2 - 0.5)
  const pant = Math.sin(phase * 6 + joy * Math.sin(phase * 4))
  const wiggle = stroking * (zone === 'rump' ? 0.17 : 0.036) * Math.sin(18 * t)
  const bellyRub = zone === 'belly' ? stroking : 0
  const sleepy = rest * (0.88 + 0.1 * Math.sin(t))
  root.position.set(dog.x, 0, dog.z)
  root.rotation.y = dog.yaw + wiggle
  body.position.y = 0.258 + 0.018 * hop - 0.082 * roll - 0.103 * rest + 0.003 * Math.sin(3.8 * phase)
  body.rotation.set(-0.05 * hop + 0.032 * rest, 0, roll * 2.29 + 0.036 * run * Math.cos(step), 'ZXY')
  body.scale.x = 1 + 0.015 * Math.sin(phase * 3.5)
  tail.rotation.y = (0.55 + 0.48 * joy) * Math.sin(phase * 12 + 3 * Math.sin(phase * 2.5))
  tail.rotation.x = 0.23 + 0.2 * Math.cos(phase * 9)
  for (const { s, hip, shin, foot, front } of legs) {
    const cycle = step + (front ? 0 : Math.PI) + (s > 0 ? Math.PI : 0)
    const lift = Math.max(0, Math.cos(cycle))
    const reflex = front ? 0 : bellyRub * 0.44 * Math.sin(t * 19 + s)
    const kick = roll * (0.42 + 0.19 * Math.sin(t * 8 + s * 1.8 + (front ? 0 : 3.14)) + reflex)
    const bend = rest * (front ? -0.96 : 1.1)
    hip.rotation.x = run * (0.62 * Math.sin(cycle) - 0.23 * lift) + bend + (front ? 1 : -1) * kick
    hip.rotation.z = s * (0.22 * rest + 0.29 * roll)
    shin.rotation.x = run * 0.76 * lift + roll * 0.63
    foot.rotation.x = -hip.rotation.x - shin.rotation.x + roll * 0.82 + (front ? 0 : rest * 2.2)
  }
  const curious = Math.sin(phase * 2.1) * 0.035 + Math.sin(phase * 0.74) * 0.075
  const scratch = zone === 'ear' ? dog.tilt : dog.tilt * 0.29
  const reach = player.seated ? 0.085 : -0.1
  const sniff = (1 - stroking) * (1 - run) * Math.pow(Math.max(0, Math.cos(phase * 0.71)), 12)
  face.node.position.x = -0.055 * roll
  face.node.position.y = 0.141 + 0.01 * hop - 0.062 * rest - 0.185 * roll - 0.009 * stroking - 0.04 * sniff
  face.node.position.z = 0.256 + 0.032 * rest + 0.081 * roll
  face.node.rotation.set(
    reach + 0.03 * pant - 0.085 * stroking + 0.25 * sniff + 0.18 * rest + 0.03 * hop + 0.61 * roll,
    dog.look + 0.14 * roll + 0.065 * Math.sin(phase * 1.59),
    curious + scratch - roll * 1.49,
    'ZYX',
  )
  const blink = clamp(1 - Math.abs((phase % 3.87) - 3.69) * 10)
  const close = clamp(Math.max(blink, sleepy, stroking * (zone === 'ear' ? 1 : 0.42 + joy * 0.74)))
  for (const eye of face.eyes) {
    eye.open.scale.y = 1 - close * 0.93
    eye.open.visible = close < 0.87
    eye.closed.visible = !eye.open.visible
  }
  face.ears.forEach((ear, i) => {
    const s = 2 * i - 1
    const flick = Math.pow(Math.max(0, Math.cos(phase * 2.4 + i * 18)), 19)
    ear.rotation.x = -0.13 * hop - 0.21 * flick - (zone === 'ear' ? 0.75 : 0.39) * stroking - 0.39 * rest
    ear.rotation.z =
      -s * (0.09 * hop + 0.16 * flick + 0.35 * stroking + 0.14 * roll + 0.05 * Math.sin(phase * 3 + i))
  })
  face.tongue.rotation.x = 0.052 * pant + 0.15 * run + 0.15 * joy
  face.tongue.rotation.z = 0.13 * Math.sin(3 * phase) + 0.55 * roll
  face.tongue.scale.z = 1 + 0.047 * pant - 0.45 * rest
}

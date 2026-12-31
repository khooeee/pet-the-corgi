import { Group } from 'three'
import { makeCoat, type Coat } from './coat.ts'
import { fluffy } from './fluffy.ts'
import { collar } from './collar.ts'
import { head } from './head.ts'
import { pelt } from './pelt.ts'
import { profile } from './surface.ts'
import { oval } from './details.ts'

const torso = profile([
  [-0.427, 0, -0.021, -0.021],
  [-0.402, 0.087, -0.098, 0.059],
  [-0.332, 0.14, -0.123, 0.122],
  [-0.237, 0.149, -0.124, 0.143],
  [-0.107, 0.122, -0.102, 0.143],
  [0.014, 0.129, -0.122, 0.146],
  [0.121, 0.135, -0.132, 0.16],
  [0.216, 0.127, -0.13, 0.19],
  [0.28, 0.104, -0.11, 0.17],
  [0.324, 0.061, -0.053, 0.14],
  [0.347, 0, 0.045, 0.045],
], (p) => {
  // Taper the shoulders above the sloping collar to meet the base of the skull.
  const throat = Math.max(0, p.y + 0.48 * p.z - 0.23)
  p.x *= 1 - 2.3 * throat
  p.y -= 0.14 * throat
  p.z -= 0.14 * throat
})
const nub = profile([
  [-0.112, 0, 0.03, 0.03],
  [-0.084, 0.032, 0.003, 0.064],
  [-0.045, 0.04, -0.028, 0.05],
  [-0.014, 0.035, -0.03, 0.04],
  [0.008, 0, 0.004, 0.004],
])
const upperArm = profile([
  [-0.086, 0, -0.035, -0.035],
  [-0.062, 0.043, -0.139, 0.048],
  [0, 0.06, -0.17, 0.07],
  [0.06, 0.047, -0.148, 0.043],
  [0.085, 0, -0.063, -0.063],
])
// Taper the upper thigh into the rump as the knee swings underneath it.
const thigh = profile([
  [-0.061, 0, -0.046, -0.046],
  [-0.044, 0.041, -0.128, 0.032],
  [0, 0.056, -0.163, 0.048],
  [0.06, 0.047, -0.146, 0.035],
  [0.085, 0, -0.063, -0.063],
])
const calf = profile([
  [-0.042, 0, -0.064, -0.064],
  [-0.029, 0.029, -0.116, -0.004],
  [0, 0.043, -0.14, 0.021],
  [0.033, 0.03, -0.126, -0.006],
  [0.045, 0, -0.081, -0.081],
])
const paw = profile([
  [-0.041, 0, 0.014, 0.014],
  [-0.03, 0.034, -0.011, 0.044],
  [0.01, 0.047, -0.015, 0.061],
  [0.046, 0.047, -0.015, 0.036],
  [0.07, 0.036, -0.012, 0.021],
  [0.083, 0, 0.009, 0.009],
])

function leg(body: Group, coat: Coat, s: number, front: boolean) {
  const hip = new Group(),
    shin = new Group(),
    foot = new Group()
  const stagger = s * (front ? 0.024 : -0.014)
  hip.position.set(s * 0.087, -0.012, (front ? 0.197 : -0.33) + stagger)
  body.add(hip)
  shin.position.set(0, -0.103, front ? 0.012 : -0.038)
  hip.add(shin)
  foot.position.set(0, -0.125, 0)
  foot.scale.set(0.87, 0.91, 0.95)
  foot.rotation.y = s * 0.083
  shin.scale.set(0.94, 1, 1.05)
  shin.add(foot)
  hip.scale.set(front ? 0.86 : 1.06, 1, front ? 0.96 : 1.2)
  pelt(hip, coat, front ? upperArm : thigh, fluffy.legs, 'leg', 72000)
  pelt(
    shin,
    coat,
    calf,
    (p, n, h, c) => {
      c.set(1, 0, 0, 0.94)
      h.set(0, -1, -0.2).setLength(0.008)
    },
    'leg',
    46000,
  )
  pelt(
    foot,
    coat,
    paw,
    (p, n, h, c) => {
      c.set(1, 0, 0, 0.94)
      h.set(0, -0.3, 0.74).setLength(0.007)
    },
    'paw',
    48000,
  )
  oval(foot, '#59362e', 0, -0.013, 0.009, 0.026, 0.006, 0.02)
  for (const i of [-1, 0, 1]) {
    oval(foot, '#523534', i * 0.021, -0.012, 0.049 - Math.abs(i) * 0.006, 0.009, 0.005, 0.012)
    oval(foot, '#c5b9a5', i * 0.019, 0.003, 0.071 - Math.abs(i) * 0.003, 0.007, 0.007, 0.012)
  }
  // The toe pads and claws are separate from the furry paw.
  for (const part of foot.children) part.userData.zone = 'paw'
  return { hip, shin, foot, s, front, stagger, anchor: hip.position.clone(), toeAngle: foot.rotation.y }
}

export function model() {
  const root = new Group(),
    sway = new Group(),
    body = new Group(),
    tail = new Group()
  root.add(sway)
  sway.add(body)
  body.position.y = 0.258
  const coat = makeCoat()
  pelt(body, coat, torso, fluffy.body, 'back')
  const face = head(body, coat)
  face.node.position.set(0, 0.19, 0.256)
  body.add(tail)
  tail.position.set(0, 0.031, -0.394)
  pelt(tail, coat, nub, fluffy.tail, 'rump')
  const legs = [-1, 1].flatMap((s) => [leg(body, coat, s, true), leg(body, coat, s, false)])
  return { root, sway, body, face, tail, legs, coat, tag: collar(body) }
}
export type Model = ReturnType<typeof model>

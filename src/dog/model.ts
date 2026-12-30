import { Group, ShaderMaterial } from 'three'
import { clamp } from '../math.ts'
import { makeCoat } from './coat.ts'
import type { Brush } from './groom.ts'
import { fluffy } from './fluffy.ts'
import { head } from './head.ts'
import { pelt } from './pelt.ts'
import { profile } from './surface.ts'
import { oval } from './details.ts'

const torso = profile([
  [-0.427, 0, -0.021, -0.021],
  [-0.402, 0.087, -0.098, 0.059],
  [-0.332, 0.14, -0.123, 0.122],
  [-0.237, 0.149, -0.124, 0.143],
  [-0.107, 0.139, -0.124, 0.14],
  [0.014, 0.144, -0.139, 0.141],
  [0.121, 0.148, -0.146, 0.149],
  [0.216, 0.135, -0.144, 0.167],
  [0.28, 0.099, -0.115, 0.161],
  [0.324, 0.063, -0.063, 0.125],
  [0.347, 0, 0.045, 0.045],
])
const nub = profile([
  [-0.112, 0, 0.03, 0.03],
  [-0.084, 0.032, 0.003, 0.064],
  [-0.045, 0.04, -0.028, 0.05],
  [-0.014, 0.035, -0.03, 0.04],
  [0.008, 0, 0.004, 0.004],
])
const thigh = profile([
  [-0.086, 0, -0.035, -0.035],
  [-0.062, 0.043, -0.139, 0.048],
  [0, 0.06, -0.17, 0.07],
  [0.06, 0.047, -0.148, 0.043],
  [0.085, 0, -0.063, -0.063],
])
const calf = profile([
  [-0.042, 0, -0.064, -0.064],
  [-0.029, 0.029, -0.116, -0.004],
  [0, 0.042, -0.14, 0.021],
  [0.033, 0.03, -0.126, -0.006],
  [0.045, 0, -0.081, -0.081],
])
const paw = profile([
  [-0.041, 0, 0.014, 0.014],
  [-0.03, 0.034, -0.011, 0.044],
  [0.01, 0.047, -0.015, 0.057],
  [0.046, 0.047, -0.015, 0.047],
  [0.07, 0.036, -0.012, 0.031],
  [0.083, 0, 0.009, 0.009],
])

function leg(body: Group, coat: ShaderMaterial, s: number, front: boolean, fringe?: Brush) {
  const hip = new Group(),
    shin = new Group(),
    foot = new Group()
  hip.position.set(s * 0.096, -0.012, front ? 0.197 : -0.28)
  body.add(hip)
  shin.position.set(0, -0.103, front ? 0 : -0.023)
  hip.add(shin)
  foot.position.set(0, -0.125, 0)
  shin.add(foot)
  hip.scale.x = front ? 0.93 : 1.18
  pelt(
    hip,
    coat,
    thigh,
    (p, n, h, c) => {
      c.set(clamp((-p.y - 0.097 + p.z * 0.4) * 30), clamp(0.2 + p.y * 6), 0)
      h.set(0, -1, -0.57).setLength(0.018)
    },
    'back',
    72000,
    fringe,
  )
  pelt(
    shin,
    coat,
    calf,
    (p, n, h, c) => {
      c.set(1, 0, 0)
      h.set(0, -1, -0.2).setLength(0.008)
    },
    'back',
    46000,
  )
  pelt(
    foot,
    coat,
    paw,
    (p, n, h, c) => {
      c.set(1, 0, 0)
      h.set(0, -0.3, 0.74).setLength(0.007)
    },
    'back',
    48000,
  )
  oval(foot, '#59362e', 0, -0.013, 0.009, 0.026, 0.006, 0.02)
  for (const i of [-1, 0, 1]) {
    oval(foot, '#523534', i * 0.021, -0.012, 0.049 - Math.abs(i) * 0.006, 0.009, 0.005, 0.012)
    oval(foot, '#fff4e1', i * 0.024, 0.008, 0.061 - Math.abs(i) * 0.006, 0.018, 0.019, 0.023)
  }
  return { hip, shin, foot, s, front }
}

export function model(id: number) {
  const root = new Group(),
    body = new Group(),
    tail = new Group()
  root.add(body)
  body.position.y = 0.258
  const coat = makeCoat(id)
  const fringe = id === 0 ? fluffy : undefined
  pelt(
    body,
    coat,
    torso,
    ({ x, y, z }, n, h, c) => {
      const chest = z - 0.24 - y * 0.36 + 0.012 * Math.sin(41 * x) + 0.01 * Math.sin(33 * z + 64 * y)
      const belly = -0.079 - y - 0.025 * Math.sin(14 * z)
      const collar = 0.038 - Math.abs(z - 0.177 - y * 0.4)
      c.set(clamp(0.5 + Math.max(chest, belly, collar) * 110), clamp(0.59 + y * 8 - z * 0.7), 0)
      h.set(x * 0.9, -0.66, z > 0.18 ? 0.28 : -1).setLength(0.029 + clamp((z - 0.12) * 7) * 0.017)
    },
    'back',
    112000,
    fringe?.body,
  )
  const face = head(body, coat, fringe)
  face.node.position.set(0, 0.141, 0.256)
  body.add(tail)
  tail.position.set(0, 0.031, -0.394)
  pelt(
    tail,
    coat,
    nub,
    (p, n, h, c) => {
      c.set(clamp((-0.073 - p.z) * 70), 0.54, 0)
      h.set(0, 0.2, -1).setLength(0.022)
    },
    'rump',
    112000,
    fringe?.tail,
  )
  const legs = [-1, 1].flatMap((s) => [
    leg(body, coat, s, true, fringe?.legs),
    leg(body, coat, s, false, fringe?.legs),
  ])
  return { root, body, face, tail, legs, coat }
}
export type Model = ReturnType<typeof model>

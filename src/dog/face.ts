import { Group } from 'three'
import { clamp } from '../math.ts'
import { profile, surface } from './surface.ts'
import { pelt } from './pelt.ts'
import { arc, oval, detail } from './details.ts'
import type { Coat } from './coat.ts'
import { eyes } from './eyes.ts'
import { smile } from './smile.ts'

const muzzle = profile(
  [
    [0.054, 0, -0.031, -0.031],
    [0.079, 0.075, -0.071, 0.018],
    [0.102, 0.068, -0.081, 0.017],
    [0.134, 0.057, -0.088, 0.002],
    [0.163, 0.052, -0.089, -0.014],
    [0.187, 0.045, -0.083, -0.021],
    [0.201, 0.033, -0.077, -0.023],
    [0.207, 0, -0.05, -0.05],
  ],
  (p, a) => {
    // A paired upper lip and a narrow bridge that runs up to the white blaze.
    p.x *= 1 - 0.28 * Math.max(0, Math.sin(a))
    if (p.y < -0.06) p.y += 0.006 * Math.exp(-((p.x / 0.011) ** 2))
  },
)
const chin = profile([
  [0.041, 0, -0.078, -0.078],
  [0.077, 0.067, -0.106, -0.057],
  [0.101, 0.056, -0.111, -0.07],
  [0.137, 0.045, -0.114, -0.083],
  [0.168, 0.037, -0.113, -0.09],
  [0.187, 0.029, -0.108, -0.089],
  [0.194, 0, -0.097, -0.097],
])
const nose = surface(
  profile(
    [
      [0.177, 0, -0.03, -0.03],
      [0.189, 0.022, -0.048, -0.016],
      [0.204, 0.029, -0.055, -0.011],
      [0.217, 0.028, -0.057, -0.013],
      [0.223, 0.019, -0.055, -0.018],
      [0.225, 0, -0.038, -0.038],
    ],
    (p) => {
      p.x *= 1 + (p.y + 0.034) * 9
      const pit = ((Math.abs(p.x) - 0.016) / 0.008) ** 2 + ((p.y + 0.035) / 0.006) ** 2
      if (p.z > 0.21) {
        p.z -= 0.0045 * Math.exp(-pit)
        p.z += 0.00013 * Math.sin(3400 * p.x + Math.sin(3800 * p.y)) * Math.cos(2980 * p.y)
      }
    },
  ),
  72,
  48,
)

export function face(head: Group, coat: Coat) {
  const parent = new Group()
  head.add(parent)
  const upper = new Group()
  parent.add(upper)
  pelt(
    upper,
    coat,
    muzzle,
    (p, n, h, c) => {
      const lip = clamp((-p.y - 0.052) * 30)
      c.set(
        1,
        0,
        0,
        Math.max(0.12, 1 - 0.54 * lip - 0.58 * clamp((p.z - 0.156) * 31) * clamp(1 - Math.abs(p.x) * 25)),
      )
      h.set(p.x * 12, -0.38, -0.61).setLength(0.0045)
    },
    'head',
    230000,
  )
  // Only the nose leather and nostrils are sensitive, not the bridge,
  // whiskers or the fur above the lip.
  const tip = new Group()
  upper.add(tip)
  detail(tip, nose, '#262429', 0.37)
  arc(tip, '#504a4b', 0.00054, [-0.011, -0.019, 0.221], [0, -0.018, 0.222], [0.007, -0.018, 0.221])
  arc(upper, '#554747', 0.001, [0, -0.054, 0.219], [0, -0.061, 0.207], [0, -0.073, 0.203])
  // The lower lip and chin move together around the jaw joint.
  const jaw = new Group(),
    lower = new Group()
  jaw.position.set(0, -0.062, 0.078)
  lower.position.copy(jaw.position).negate()
  jaw.add(lower)
  parent.add(jaw)
  pelt(
    lower,
    coat,
    chin,
    (p, n, h, c) => {
      c.set(1, 0, 0, 0.76)
      h.set(p.x * 8, -0.65, -0.72).setLength(0.006)
    },
    'head',
    110000,
  )
  const gum = new Group()
  lower.add(gum)
  oval(gum, '#2d2122', 0, -0.095, 0.17, 0.032, 0.006, 0.025)
  oval(gum, '#6c4140', 0, -0.088, 0.18, 0.023, 0.004, 0.019)
  for (let i = -2; i <= 2; i++) {
    oval(gum, '#c4b8ab', i * 0.0065, -0.093, 0.195 - 0.0009 * i * i, 0.0037, 0.0026, 0.0019)
  }
  for (const s of [-1, 1]) {
    oval(tip, '#0e0c10', s * 0.016, -0.034, 0.221, 0.0069, 0.0045, 0.002, -1).rotation.z = s * 0.38
    arc(
      tip,
      '#151118',
      0.0012,
      [s * 0.015, -0.038, 0.222],
      [s * 0.022, -0.04, 0.22],
      [s * 0.027, -0.039, 0.214],
    )
    arc(
      upper,
      '#322222',
      0.0016,
      [s * 0.057, -0.067, 0.106],
      [s * 0.052, -0.071, 0.115],
      [s * 0.048, -0.079, 0.13],
      [s * 0.036, -0.085, 0.163],
      [s * 0.022, -0.085, 0.188],
      [0, -0.079, 0.202],
    )
    for (let i = 0; i < 3; i++) {
      oval(
        upper,
        '#826559',
        s * (0.032 + i * 0.004),
        -0.066 + i * 0.006,
        0.199 - 0.004 * i,
        0.0014,
        0.0011,
        0.0013,
      )
      arc(
        upper,
        '#bdb6a9',
        0.00019,
        [s * 0.029, -0.067 + i * 0.006, 0.187],
        [s * 0.063, -0.064 + i * 0.005, 0.186 - i * 0.009],
        [s * 0.108, -0.075 + i * 0.007, 0.171 - i * 0.016],
      )
    }
  }
  tip.traverse((part) => (part.userData.zone = 'nose'))
  gum.traverse((part) => (part.userData.zone = 'mouth'))
  const inside = new Group()
  parent.add(inside)
  const mouth = smile(inside, upper)
  inside.traverse((part) => (part.userData.zone = 'mouth'))
  return { jaw, eyes: eyes(head), ...mouth }
}

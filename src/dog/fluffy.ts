import { clamp } from '../math.ts'
import type { Brush } from './groom.ts'

// Comb adjacent strands in the same direction. A shallow wave breaks up the
// outline of the ruff while keeping the forehead, muzzle and legs smooth.
const cheeks: Brush = ({ x, y, z }, n, hair, color) => {
  const side = Math.abs(x)
  const wave = Math.sin(144 * y + 38 * z + Math.sin(x * 72))
  const blaze = 0.0095 + 0.002 * Math.sin(45 * y) + 0.027 * Math.exp(-((y + 0.017) ** 2) / 0.0017)
  const bib = -0.046 + 0.66 * side - 0.047 * clamp((side - 0.077) * 23) + 0.004 * wave
  const front = clamp((z + 0.022) * 22)
  const white = clamp(0.5 + Math.max(bib - y, z > 0.037 || y > 0.095 ? blaze - side : -1) * 112)
  const brow = Math.exp(-((side - 0.054) ** 2 / 0.00046 + (y - 0.066) ** 2 / 0.00014)) * front
  const lid = Math.exp(-((side - 0.055) ** 2 / 0.00065 + (y - 0.031) ** 2 / 0.00045)) * front
  const shade =
    1 - 0.75 * lid - 0.24 * clamp((-y - 0.03) * 14) - 0.23 * clamp((0.083 - side) * 34) * clamp(-y * 17) * front
  color.set(Math.max(white, 0.52 * brow), clamp(0.21 + side * 3.4 + lid * 0.62 - z * 3.6), 0, shade)
  const fringe = clamp((side - 0.067) * 21) * clamp((0.051 - y) * 10)
  hair
    .set(x * 6.4, Math.tanh((y - 0.006) * 33) * 0.83 - 0.23 + 0.12 * wave, -0.82)
    .setLength(0.008 + fringe * (0.023 + 0.005 * wave) + clamp((0.06 - z) * 9) * 0.011)
}

const ears: Brush = ({ x, y, z }, n, hair, color) => {
  const t = y / 0.163
  const width = 0.057 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t), 0.83)), 0.46) * (1.1 - 0.39 * t)
  const u = Math.abs(Math.abs(x) - (0.079 * t + 0.008 * Math.sin(t * Math.PI)))
  const rim =
    clamp((width - u - 0.006) * 250) * clamp(n.z * 3) * clamp((0.924 - t) * 16) * clamp((t - 0.118) * 11)
  const hollow = clamp(-z * 67 + 0.54) * rim
  const depth = hollow * clamp((0.75 - t) * 2.4)
  color.set(rim * 0.87, 0.82, clamp(0.13 * rim + depth * 1.32), 1 - depth * 0.82)
  hair
    .set(-0.51 * Math.sign(x) + 0.21 * Math.sin(106 * y), 0.78, -0.22)
    .setLength(0.005 + 0.015 * rim * clamp((0.86 - t) * 2.4))
}

const body: Brush = ({ x, y, z }, n, hair, color) => {
  const chest = clamp((z - 0.08) * 8)
  const rump = clamp((-z - 0.18) * 8)
  const wave = Math.sin(z * 91 + 20 * y + Math.sin(x * 64 + y * 54))
  const bib = z - 0.193 - y * 0.33 + 0.012 * wave
  const belly = -0.058 - y + 0.012 * Math.cos(18 * z)
  const white = clamp(0.5 + Math.max(bib, belly) * 33)
  const shadow = chest * clamp((y + 0.014) * 12) * clamp(1 - Math.abs(x) * 6)
  const fold = chest * clamp(1 - Math.abs(z - 0.25 - y * 0.48) * 22)
  // Compress the fur along the collar, then shade the shorter hair under the jaw.
  const aboveCollar = y - 0.04 + (z - 0.35) * 0.48
  const neck = clamp((z - 0.12) * 6) * Math.exp(-((aboveCollar / 0.025) ** 2))
  const throat = clamp((aboveCollar + 0.005) * 22)
  const shade = 1 - shadow * 0.34 - 0.18 * fold - 0.28 * neck - 0.21 * clamp((-y - 0.064) * 12)
  color.set(white, clamp(0.33 - 0.48 * y - 0.15 * z + 0.06 * wave), 0, shade * (1 - 0.63 * throat))
  const length =
    (0.032 + chest * 0.024 + rump * 0.014 + 0.006 * wave - 0.016 * clamp((-y - 0.06) * 12)) * (1 - 0.82 * neck)
  hair.set(x * 2.3 + 0.23 * wave, -0.87, -0.94 + chest * 1.11 + 0.18 * wave)
    .setLength(length * (1 - 0.3 * throat))
}

const legs: Brush = ({ x, y, z }, n, hair, color) => {
  color.set(clamp((-y - 0.052 + z * 0.64) * 25), 0.29, 0, 0.71 + 0.27 * clamp(-y * 11))
  hair.set(x * 4, -1, -0.66).setLength(0.016 + 0.021 * clamp((0.026 - z) * 12))
}

const tail: Brush = (p, n, hair, color) => {
  color.set(clamp((-0.073 - p.z) * 70), 0.24, 0, 1)
  hair.set(p.x * 14, 0.29, -1).setLength(0.025)
}

export const fluffy = { cheeks, ears, body, legs, tail }

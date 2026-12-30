import { clamp } from '../math.ts'
import type { Brush } from './groom.ts'

// Biscuit's long outer coat. Neighbouring hairs follow the same locks, while
// the short coat underneath stays visible around the eyes, nose and feet.
const cheeks: Brush = ({ x, y, z }, n, hair, color) => {
  const side = Math.abs(x)
  const ruff = clamp((side - 0.086) * 25) * clamp((0.072 - y) * 13)
  const wave = Math.sin(y * 157 + 26 * z + Math.sin(x * 90))
  const fringe = clamp((0.085 - z) * 22)
  const blaze = 0.016 + 0.003 * Math.sin(y * 66) + 0.024 * Math.exp(-((y + 0.03) ** 2) / 0.0018)
  if (z > 0.05 || y > 0.08) color.x = Math.max(color.x, clamp((blaze - side) * 200 + 0.5))
  color.x = Math.max(color.x, clamp((side * 0.26 - y - 0.052 + 0.003 * wave) * 150))
  const outward = 1 - clamp((0.044 - y) * 6)
  hair.set(x * 6, 1.46 * outward - 0.94 + 0.18 * wave, -0.46)
  hair.setLength(0.005 + 0.014 * fringe + ruff * (0.039 + 0.006 * wave))
}

const ears: Brush = ({ x, y }, n, hair, color) => {
  const tuft = clamp((0.104 - y) * 14)
  hair.set(6 * x, 0.9, -0.45).setLength(0.009 + 0.027 * tuft)
  color.x = Math.max(color.x, tuft * clamp(n.z))
}

const body: Brush = ({ x, y, z }, n, hair, color) => {
  const chest = clamp((z - 0.08) * 8)
  const rump = clamp((-z - 0.18) * 8)
  const wave = Math.sin(z * 118 + 26 * y + Math.sin(x * 69 + y * 58))
  const bib = clamp((z - 0.121 - y * 0.43 + 0.007 * wave) * 62)
  color.x = Math.max(color.x, bib, clamp((-y - 0.049 + wave * 0.005) * 46))
  const tuck = clamp((-0.05 - y) * 12)
  const length = 0.048 + chest * 0.029 + rump * 0.018 + 0.009 * wave - 0.027 * tuck
  hair.set(2.6 * x + 0.18 * wave, -0.86, -0.89 + chest * 1.18 + wave * 0.17).setLength(length)
}

const legs: Brush = ({ x, y, z }, n, hair, color) => {
  const fringe = clamp((0.026 - z) * 12)
  color.x = Math.max(color.x, clamp((-y - 0.064 + z * 0.42) * 42))
  hair.set(x * 4, -1, -0.66).setLength(0.021 + 0.038 * fringe)
}

const tail: Brush = (p, n, hair) => {
  hair.set(p.x * 16, 0.38, -1).setLength(0.027)
}

export const fluffy = { cheeks, ears, body, legs, tail }

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const damp = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt))
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

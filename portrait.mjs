import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { Color, Vector3 } from 'three'
import { model } from './src/dog/model.ts'

// A small orthographic rasterizer for Biscuit’s portrait.
// It also supplies the offline icon and loading screen.
const size = 256,
  scale = 4,
  width = size * scale
const pixels = new Uint8ClampedArray(width * width * 4)
const depth = new Float32Array(width * width)
const light = new Vector3(0.77, 0.76, -0.41).normalize()

function smooth(lo, hi, x) {
  const y = Math.max(0, Math.min(1, (x - lo) / (hi - lo)))
  return y * y * (3 - 2 * y)
}

function draw(a, b, c) {
  const x1 = b.x - a.x,
    x2 = c.x - a.x,
    y1 = b.y - a.y,
    y2 = c.y - a.y
  const det = x1 * y2 - x2 * y1
  if (!det) return
  const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
  const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)))
  const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)))
  const bottom = Math.min(width - 1, Math.floor(Math.max(a.y, b.y, c.y)))
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const u = ((x - a.x) * y2 - (y - a.y) * x2) / det
      const v = ((y - a.y) * x1 - (x - a.x) * y1) / det
      const w = 1 - u - v
      if (u < 0 || v < 0 || w < 0) continue
      const z = a.z * w + b.z * u + c.z * v
      const i = y * width + x
      if (z < depth[i]) continue
      let alpha = 1
      if (a.t !== undefined) {
        const u0 = w * a.across + u * b.across + v * c.across
        const t = w * a.t + u * b.t + v * c.t
        alpha = 0.82 * (1 - smooth(0.03, 1, Math.abs(u0))) * (1 - smooth(0.36, 1, t))
      } else depth[i] = z
      const old = pixels[4 * i + 3] / 255
      const next = alpha + old * (1 - alpha)
      if (next === 0) continue
      const mix = (channel, value) => (alpha * value + pixels[4 * i + channel] * old * (1 - alpha)) / next
      pixels[4 * i] = mix(0, w * a.r + u * b.r + v * c.r)
      pixels[4 * i + 1] = mix(1, w * a.g + u * b.g + v * c.g)
      pixels[4 * i + 2] = mix(2, w * a.b + u * b.b + v * c.b)
      pixels[4 * i + 3] = next * 255
    }
}

function paint(mesh) {
  if (!mesh.isMesh) return
  const { position, normal, coat, fiber } = mesh.geometry.attributes
  const m = mesh.material
  const p = new Vector3(),
    n = new Vector3(),
    color = new Color()
  const white = new Color('#fff8eb'),
    pink = new Color('#d28e7e')
  const points = []
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
    n.fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld)
    const sun = Math.max(0, n.dot(light))
    if (coat) {
      color
        .copy(m.uniforms.ginger.value)
        .lerp(m.uniforms.saddle.value, coat.getY(i))
        .lerp(white, coat.getX(i))
        .lerp(pink, coat.getZ(i))
        .multiplyScalar((0.7 + 0.18 * n.y + 0.52 * sun) * coat.getW(i))
        .addScalar(sun * (0.31 * (1 - Math.abs(n.z)) ** 3 + (fiber?.getY(i) ?? 0) * 0.06))
    } else {
      color.copy(m.color)
      if (!m.isMeshBasicMaterial) color.multiplyScalar(0.75 + 0.24 * n.y + 0.66 * sun)
    }
    color.convertLinearToSRGB().multiplyScalar(255)
    points.push({
      x: width * (0.5 + p.x / 0.465),
      y: width * (0.5 + (0.464 - p.y) / 0.465),
      z: p.z,
      across: fiber?.getX(i),
      t: fiber?.getY(i),
      r: color.r,
      g: color.g,
      b: color.b,
    })
  }
  const idx = mesh.geometry.index?.array
  for (let i = 0; i < (idx?.length ?? points.length); i += 3) {
    draw(points[idx?.[i] ?? i], points[idx?.[i + 1] ?? i + 1], points[idx?.[i + 2] ?? i + 2])
  }
}

function portrait() {
  const dog = model()
  dog.face.node.rotation.y = -0.055
  dog.face.node.rotation.z = -0.085
  dog.face.jaw.rotation.x = 0.04
  dog.tail.visible = false
  dog.root.updateMatrixWorld()
  depth.fill(-10)
  for (const fur of [false, true]) {
    dog.root.traverseVisible((mesh) => {
      if (mesh.isMesh && mesh.material.transparent === fur) paint(mesh)
    })
  }
  const png = new PNG({ width: size, height: size })
  for (let i = 0; i < size * size; i++) {
    const sum = [0, 0, 0, 0]
    const start = scale * ((i % size) + Math.floor(i / size) * width)
    for (let y = 0; y < scale; y++)
      for (let x = 0; x < scale; x++) {
        for (let c = 0; c < 4; c++) {
          const offset = (start + y * width + x) * 4
          sum[c] += pixels[offset + c] * (c === 3 ? 1 : pixels[offset + 3] / 255)
        }
      }
    for (let c = 0; c < 4; c++)
      png.data[i * 4 + c] = Math.round(
        c === 3 ? sum[c] / (scale * scale) : (sum[c] * 255) / Math.max(sum[3], 1),
      )
  }
  writeFileSync('assets/biscuit.png', PNG.sync.write(png))
}

portrait()

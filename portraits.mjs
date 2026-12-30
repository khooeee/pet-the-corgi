import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { Color, Vector3 } from 'three'
import { model } from './src/dog/model.ts'
import { coats } from './src/dog/coat.ts'

// A small orthographic rasterizer for the four dog picker icons.
// Produce them at build time so the menu doesn't need its own WebGL context.
const size = 256,
  scale = 4,
  width = size * scale
const pixels = new Uint8ClampedArray(width * width * 4)
const depth = new Float32Array(width * width)
const light = new Vector3(0.77, 0.76, -0.41).normalize()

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
      depth[i] = z
      pixels[4 * i] = w * a.r + u * b.r + v * c.r
      pixels[4 * i + 1] = w * a.g + u * b.g + v * c.g
      pixels[4 * i + 2] = w * a.b + u * b.b + v * c.b
      pixels[4 * i + 3] = 255
    }
}

function paint(mesh) {
  if (!mesh.isMesh) return
  const { position, normal, coat, tip } = mesh.geometry.attributes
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
        .addScalar(sun * (0.31 * (1 - Math.abs(n.z)) ** 3 + tip.getX(i) * 0.09))
    } else {
      color.copy(m.color)
      if (!m.isMeshBasicMaterial) color.multiplyScalar(0.75 + 0.24 * n.y + 0.66 * sun)
    }
    color.convertLinearToSRGB().multiplyScalar(255)
    points.push({
      x: width * (0.5 + p.x / 0.44),
      y: width * (0.5 + (0.411 - p.y) / 0.44),
      z: p.z,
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

for (let i = 0; i < coats.length; i++) {
  const dog = model(i)
  dog.face.node.rotation.y = [-0.15, 0.23, -0.33, 0.08][i]
  dog.face.node.rotation.z = [-0.08, 0.14, 0.03, -0.17][i]
  for (const eye of dog.face.eyes) eye.closed.visible = false
  dog.face.ears[1].rotation.z = i === 2 ? -0.5 : 0
  dog.tail.visible = false
  dog.root.updateMatrixWorld()
  pixels.fill(0)
  depth.fill(-10)
  dog.root.traverseVisible(paint)
  const png = new PNG({ width: size, height: size })
  for (let i = 0; i < size * size; i++) {
    const sum = [0, 0, 0, 0]
    const start = scale * ((i % size) + Math.floor(i / size) * width)
    for (let y = 0; y < scale; y++)
      for (let x = 0; x < scale; x++) {
        for (let c = 0; c < 4; c++) sum[c] += pixels[(start + y * width + x) * 4 + c]
      }
    for (let c = 0; c < 4; c++) png.data[i * 4 + c] = Math.round(sum[c] / (scale * scale))
  }
  writeFileSync('assets/corgi-' + i + '.png', PNG.sync.write(png))
}

import { BufferGeometry, BufferAttribute, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { surface, type Shape } from './surface.ts'
import { groom, type Brush } from './groom.ts'

export type Zone = 'head' | 'ear' | 'back' | 'rump' | 'belly'
const cache = new Map<Shape, { skin: BufferGeometry; fur: BufferGeometry; fringe?: BufferGeometry }>()

export function pelt(
  parent: Group,
  coat: ShaderMaterial,
  shape: Shape,
  brush: Brush,
  zone: Zone,
  density = 112000,
  feather?: Brush,
) {
  let layers = cache.get(shape)
  if (!layers) {
    const skin = density < 90000 ? surface(shape, 24, 16) : surface(shape)
    skin.setAttribute('tip', new BufferAttribute(new Float32Array(skin.getAttribute('position').count), 1))
    layers = { skin, fur: groom(skin, brush, density) }
    cache.set(shape, layers)
  }
  const body = new Mesh(layers.skin, coat)
  body.userData.zone = zone
  parent.add(body)
  addHair(parent, layers.fur, coat)
  if (feather) {
    // Pick the soft outline with one smooth surface, even between individual hairs.
    const target = new Mesh(touchSurface(layers.skin, feather), coat)
    target.visible = false
    target.userData.zone = zone
    body.add(target)
    layers.fringe ??= groom(layers.skin, brush, density * 0.62, feather)
    addHair(parent, layers.fringe, coat)
  }
}

function addHair(parent: Group, geometry: BufferGeometry, coat: ShaderMaterial) {
  const hair = new Mesh(geometry, coat)
  hair.raycast = () => {}
  // Distinct draw ranges while all dogs reuse the same GPU buffers.
  const position = new Vector3()
  hair.onBeforeRender = (_, __, camera) => {
    const d = position.setFromMatrixPosition(hair.matrixWorld).distanceTo(camera.position)
    const count = hair.geometry.getAttribute('position').count
    hair.geometry.setDrawRange(0, 3 * Math.floor((count / 3) * Math.min(1, 2 / (d * d))))
  }
  parent.add(hair)
}

function touchSurface(skin: BufferGeometry, feather: Brush) {
  const surface = new BufferGeometry()
  const points = skin.getAttribute('position').clone()
  surface.setIndex(skin.index)
  surface.setAttribute('position', points)
  const p = new Vector3(),
    n = new Vector3(),
    hair = new Vector3(),
    color = new Vector3()
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i)
    n.fromBufferAttribute(skin.getAttribute('normal'), i)
    feather(p, n, hair, color)
    p.addScaledVector(n, hair.length() * 0.54)
    points.setXYZ(i, p.x, p.y, p.z)
  }
  return surface
}

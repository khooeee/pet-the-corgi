import { BufferGeometry, BufferAttribute, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { surface, type Shape } from './surface.ts'
import { groom, type Brush } from './groom.ts'

export type Zone = 'head' | 'ear' | 'back' | 'rump' | 'belly'
const cache = new Map<Shape, [BufferGeometry, BufferGeometry]>()

export function pelt(
  parent: Group,
  coat: ShaderMaterial,
  shape: Shape,
  brush: Brush,
  zone: Zone,
  density = 112000,
) {
  let pair = cache.get(shape)
  if (!pair) {
    const skin = density < 90000 ? surface(shape, 24, 16) : surface(shape)
    skin.setAttribute('tip', new BufferAttribute(new Float32Array(skin.getAttribute('position').count), 1))
    pair = [skin, groom(skin, brush, density)]
    cache.set(shape, pair)
  }
  const body = new Mesh(pair[0], coat)
  body.userData.zone = zone
  const hair = new Mesh(pair[1], coat)
  hair.raycast = () => {}
  // Distinct draw ranges while all dogs reuse the same GPU buffers.
  const position = new Vector3()
  hair.onBeforeRender = (_, __, camera) => {
    const d = position.setFromMatrixPosition(hair.matrixWorld).distanceTo(camera.position)
    const count = hair.geometry.getAttribute('position').count
    hair.geometry.setDrawRange(0, 3 * Math.floor((count / 3) * Math.min(1, 2 / (d * d))))
  }
  parent.add(body, hair)
  return body
}

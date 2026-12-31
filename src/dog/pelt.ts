import { Group, Mesh, Vector3 } from 'three'
import { surface, type Shape } from './surface.ts'
import { groom, type Brush } from './groom.ts'
import type { Coat } from './coat.ts'

export type Zone = 'head' | 'ear' | 'back' | 'rump' | 'belly' | 'leg' | 'paw'
const cache = new Map<Shape, ReturnType<typeof groom>>()

export function pelt(parent: Group, coat: Coat, shape: Shape, brush: Brush, zone: Zone, density = 108000) {
  let layers = cache.get(shape)
  if (!layers) {
    const skin = density < 90000 ? surface(shape, 24, 16) : surface(shape)
    layers = groom(skin, brush, density)
    cache.set(shape, layers)
  }
  const skin = new Mesh(layers.skin, coat.skin)
  const hair = new Mesh(layers.fur, coat.fur)
  // A continuous outline accepts strokes between hairs without raycasting the ribbons.
  const target = new Mesh(layers.touch, coat.skin)
  target.userData.zone = zone
  target.visible = false
  skin.raycast = hair.raycast = () => {}
  const position = new Vector3()
  hair.onBeforeRender = (_, __, camera) => {
    const d = position.setFromMatrixPosition(hair.matrixWorld).distanceTo(camera.position)
    const count = hair.geometry.index!.count
    hair.geometry.setDrawRange(0, 12 * Math.floor((count / 12) * Math.min(1, 2 / (d * d))))
  }
  parent.add(skin, hair, target)
}

import { MathUtils, PerspectiveCamera } from 'three'
import { clamp } from '../math.ts'
import type { Biscuit } from './biscuit.ts'
import type { Walk } from './walk.ts'

export function viewpoint() {
  const camera = new PerspectiveCamera(48, 1, 0.027, 75)
  let halfWidth = 0.8
  const resize = (w: number, h: number) => {
    camera.aspect = w / h
    camera.fov = Math.max(48, (Math.atan(0.36 / camera.aspect) * 360) / Math.PI)
    halfWidth = camera.aspect * Math.tan((camera.fov * Math.PI) / 360)
    camera.updateProjectionMatrix()
  }
  function update(player: Walk, dog: Biscuit) {
    const { yaw } = player
    const { overview, phase } = dog.fetch
    // During fetch only the player controls the view. No bob or pose adjustments.
    const { roll, sit, sploot } = phase === 'idle' ? dog : { roll: 0, sit: 0, sploot: 0 }
    const bob = phase === 'idle' ? 0.009 * player.motion * Math.sin(player.stride) : 0
    const height = 0.48 + bob + 1.24 * overview
    // Make room for the full length of the dog on a narrow screen.
    const lying = roll + sploot
    const space = Math.max(0, 0.64 / halfWidth - 1.29) * lying + 0.12 * sit
    const retreat = MathUtils.lerp(space, 1.23, overview)
    const center = Math.max(0, 0.43 - halfWidth)
    // Keep the sideways travel visible. Only pan for a roll on narrower screens.
    const pan = clamp(0.56 - halfWidth, 0, 0.065) * roll ** 2
    const shift = (center * (1 - sit - lying) + 0.115 * sploot + 0.13 * sit - pan) * (1 - overview)
    camera.position.set(
      player.x - Math.sin(yaw) * retreat + Math.cos(yaw) * shift,
      height,
      player.z + Math.cos(yaw) * retreat + Math.sin(yaw) * shift,
    )
    // Look down as the forepaws reach forward, then hold steady through the turn.
    const crouch = 1 - (1 - roll) ** 3
    const extra = 0.045 * sit - 0.067 * Math.min(1, crouch + sploot) + 0.095 * space
    camera.rotation.set(player.pitch + extra - 0.308 * overview, -yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  return { camera, resize, update }
}

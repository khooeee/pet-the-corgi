import { MathUtils, PerspectiveCamera } from 'three'
import { clamp, wrap } from '../math.ts'
import { distance, type Biscuit } from './biscuit.ts'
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
    const { roll, sit, sploot, fetch } = dog
    // Rise to see the throwing lane, then follow the chase without moving the player.
    const { overview } = fetch
    const tracking = fetch.framing * (1 - overview)
    const follow = tracking * MathUtils.smoothstep(distance(dog, player), 1.8, 4.6)
    const dx = dog.x - player.x, dz = dog.z - player.z
    // On a wide throw, keep both the ball and the approaching dog in view.
    const lead = fetch.outbound ? MathUtils.smoothstep(distance(dog, fetch.landing), 0.5, 1.6) * 0.5 : 0
    const bearing = Math.atan2(dx + lead * (fetch.landing.x - dog.x), -dz - lead * (fetch.landing.z - dog.z))
    const yaw = player.yaw + tracking * wrap(bearing - player.yaw)
    const height = 0.48 + 0.009 * player.motion * Math.sin(player.stride) + 1.24 * overview + 0.42 * follow
    // Make room for the full length of the dog on a narrow screen.
    const lying = roll + sploot
    const space = Math.max(0, 0.64 / halfWidth - 1.29) * lying + 0.12 * sit
    const retreat = MathUtils.lerp(Math.max(space, fetch.framing * (0.77 / halfWidth - 1.27), 0.18 * tracking), 0.96, overview)
    const center = Math.max(0, 0.43 - halfWidth)
    // Keep the sideways travel visible. Only pan for a roll on narrower screens.
    const pan = clamp(0.56 - halfWidth, 0, 0.065) * roll ** 2
    const shift = (center * (1 - sit - lying) + 0.115 * sploot + 0.13 * sit - pan) * (1 - overview)
    camera.position.set(
      player.x + 0.48 * dx * follow - Math.sin(yaw) * retreat + Math.cos(yaw) * shift,
      height,
      player.z + 0.48 * dz * follow + Math.cos(yaw) * retreat + Math.sin(yaw) * shift,
    )
    // Look down as the forepaws reach forward, then hold steady through the turn.
    const crouch = 1 - (1 - roll) ** 3
    const extra = 0.045 * sit - 0.067 * Math.min(1, crouch + sploot) + 0.095 * space - 0.08 * fetch.lookDown
    camera.rotation.set(MathUtils.lerp(player.pitch + extra, -0.42, overview) - 0.048 * follow, -yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  return { camera, resize, update }
}

import { PerspectiveCamera } from 'three'
import { damp } from '../math.ts'
import type { Walk } from './walk.ts'

export function viewpoint() {
  const camera = new PerspectiveCamera(48, 1, 0.027, 75)
  let halfWidth = 0.8
  const resize = (w: number, h: number) => {
    camera.aspect = w / h
    camera.fov = Math.max(48, (Math.atan(0.33 / camera.aspect) * 360) / Math.PI)
    halfWidth = camera.aspect * Math.tan((camera.fov * Math.PI) / 360)
    camera.updateProjectionMatrix()
  }
  let extra = 0,
    retreat = 0,
    shift = 0
  function update(player: Walk, roll: number, dt: number) {
    const height = player.height + 0.009 * player.motion * Math.sin(player.stride)
    const { yaw, seated } = player
    // Make room for the full length of the dog on a narrow screen.
    const reach = seated ? 1.025 : 1.29
    retreat = damp(retreat, Math.max(0, 0.615 / halfWidth - reach) * roll, 7, dt)
    shift = damp(shift, (seated ? 0.105 : 0.15) * roll, 7, dt)
    camera.position.set(
      player.x - Math.sin(yaw) * retreat + Math.cos(yaw) * shift,
      height,
      player.z + Math.cos(yaw) * retreat + Math.sin(yaw) * shift,
    )
    extra = damp(extra, (seated ? 0.115 : 0) - 0.136 * roll + 0.109 * retreat, 5, dt)
    camera.rotation.set(player.pitch + extra, -player.yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
  }
  return { camera, resize, update }
}

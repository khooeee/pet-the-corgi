import { Camera, type Object3D, Raycaster, Vector2, Vector3 } from 'three'
import type { Model } from '../dog/model.ts'
import type { Zone } from '../dog/pelt.ts'
import { clamp } from '../math.ts'
import { type Biscuit, distance } from './biscuit.ts'
import type { Walk } from './walk.ts'
import type { controls } from './controls.ts'

export function pointer(
  canvas: HTMLCanvasElement,
  camera: Camera,
  rig: Model,
  dog: Biscuit,
  player: Walk,
  ui: ReturnType<typeof controls>,
  ball: Object3D,
) {
  const ray = new Raycaster()
  const ndc = new Vector2(),
    local = new Vector3(),
    sweep = new Vector3()
  type Hit = { point: Vector3; node: Object3D; zone: Zone | 'eye' | 'snout' }
  let drag: { id: number; x: number; y: number; travel: number; petting?: boolean; far?: boolean } | undefined
  let lastHeart = -1
  let aimingPointer: number | undefined
  const onBall = () => ball.visible && ray.intersectObject(ball).length > 0
  const pick = (x: number, y: number): Hit | undefined => {
    ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hit = ray.intersectObject(rig.root, true)[0]
    if (!hit) return
    let zone: Hit['zone'] = hit.object.userData.zone ?? 'head'
    if (zone === 'back') {
      rig.body.worldToLocal(local.copy(hit.point))
      if (local.z < -0.205) zone = 'rump'
      else if (dog.roll > 0.48 || local.y < -0.09) zone = 'belly'
    }
    return { point: hit.point, node: hit.object, zone }
  }
  const pet = (hit: Hit, x: number, y: number, gesture: 'pat' | 'drag', dx = 0, dy = 0) => {
    const { point, zone } = hit
    const cheek = rig.face.node.worldToLocal(local.copy(point)).x
    if (zone === 'eye' || zone === 'snout') {
      dog.pullAway(zone, cheek)
      ui.growl()
      ui.hint(zone === 'eye' ? 'Mind his eyes' : 'Skip the snout')
      // A retreat can move a cheek under the pointer. Wait for a new stroke.
      drag = undefined
      return
    }
    const amount = gesture === 'pat' ? 0.22 : Math.min(0.22, Math.hypot(dx, dy) * 0.003)
    dog.stroke(zone, amount, -clamp(cheek / 0.09, -1, 1), gesture)
    dog.pet.held = true
    sweep.set(dx, -dy, 0).multiplyScalar(0.1).clampLength(0, 1).applyQuaternion(camera.quaternion)
    rig.coat.ruffles.touch(hit.node, point, dog.time, gesture === 'drag' ? sweep : undefined)
    const hints = {
      head: 'Head pats',
      ear: 'Ear scratches',
      belly: 'Belly rubs',
      back: 'Back scratches',
      rump: 'Wiggle time',
    }
    ui.hint(hints[zone])
    if (dog.time - lastHeart > 0.55) {
      ui.heart(x, y)
      lastHeart = dog.time
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || aimingPointer !== undefined || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    ui.start()
    player.stop()
    const { clientX: x, clientY: y } = e
    if (dog.fetch.aiming) {
      aimingPointer = e.pointerId
      ui.aim.pointAt(x, y)
      return
    }
    const hit = pick(x, y)
    if (onBall()) {
      if (dog.fetch.phase === 'ready') ui.fetchBall()
      return
    }
    drag = { id: e.pointerId, x, y, travel: 0 }
    if (hit) {
      if (distance(player, dog) > 1.94 && hit.zone !== 'eye' && hit.zone !== 'snout') {
        drag.far = true
        rig.coat.ruffles.touch(hit.node, hit.point, dog.time)
      } else {
        drag.petting = true
        pet(hit, x, y, 'pat')
      }
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    const { clientX: x, clientY: y } = e
    if (dog.fetch.aiming) {
      if (drag) endDrag()
      if (aimingPointer === undefined || aimingPointer === e.pointerId) ui.aim.pointAt(x, y)
      return
    }
    if (!drag) {
      canvas.style.cursor = pick(x, y) || (dog.fetch.phase === 'ready' && onBall()) ? 'pointer' : 'grab'
      return
    }
    if (drag.id !== e.pointerId) return
    const dx = x - drag.x,
      dy = y - drag.y
    drag.travel += Math.hypot(dx, dy)
    drag.x = x
    drag.y = y
    if (drag.petting) {
      const hit = pick(x, y)
      if (hit) pet(hit, x, y, 'drag', dx, dy)
      else dog.pet.held = false
    } else if (drag.travel > 5) {
      const unit = 1.65 / Math.max(430, Math.min(innerHeight, innerWidth))
      player.look(dx * unit, dy * unit)
      canvas.style.cursor = 'grabbing'
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (aimingPointer === e.pointerId) {
      if (dog.fetch.aiming) {
        ui.aim.pointAt(e.clientX, e.clientY)
        ui.throwBall()
      }
      endDrag()
      return
    }
    if (drag?.id !== e.pointerId) return
    if (!dog.fetch.aiming && !drag.petting && drag.travel < 7) {
      if (drag.far) ui.call()
      else {
        pick(e.clientX, e.clientY)
        const { origin, direction } = ray.ray
        if (direction.y < -0.008) {
          const d = Math.min(7, -origin.y / direction.y)
          player.go(origin.x + d * direction.x, origin.z + d * direction.z)
        }
      }
    }
    endDrag()
  })
  function endDrag() {
    aimingPointer = undefined
    dog.pet.held = false
    drag = undefined
    canvas.style.cursor = 'grab'
  }
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === aimingPointer || e.pointerId === drag?.id) endDrag()
  })
  window.addEventListener('blur', endDrag)
}

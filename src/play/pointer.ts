import { Camera, type Object3D, Raycaster, Vector2, Vector3 } from 'three'
import type { Model } from '../dog/model.ts'
import type { Zone } from '../dog/pelt.ts'
import { clamp } from '../math.ts'
import { type Biscuit, distance } from './biscuit.ts'
import type { Walk } from './walk.ts'
import type { controls } from './controls.ts'
import { aimGesture } from './aim-gesture.ts'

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
  type Detail = 'eye' | 'nose' | 'mouth' | 'tag'
  type Hit = { point: Vector3; node: Object3D; zone: Zone | Detail }
  const detail = (zone: Hit['zone']): zone is Detail =>
    zone === 'eye' || zone === 'nose' || zone === 'mouth' || zone === 'tag'
  let drag: { id: number; x: number; y: number; travel: number; petting?: boolean; far?: boolean } | undefined
  let lastHeart = -1
  const aim = aimGesture(player, dog, ui.aim.pointAt)
  const dragUnit = () => 1.65 / Math.max(430, Math.min(innerHeight, innerWidth))
  const onBall = () => ball.visible && ray.intersectObject(ball).length > 0
  const pick = (x: number, y: number): Hit | undefined => {
    ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    // The coat uses invisible touch surfaces, but a hidden tongue or teeth
    // must never intercept a pat on the fur in front of them.
    const hit = ray.intersectObject(rig.root, true).find(({ object }) =>
      object.userData.zone !== 'mouth' || (object.visible && object.parent?.visible),
    )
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
    if (detail(zone)) {
      if (zone === 'tag') {
        if (gesture === 'drag') return
        dog.pet.tapTag(rig.tag.worldToLocal(local.copy(point)).x)
      } else if (zone === 'eye') {
        dog.pet.blink(rig.face.node.worldToLocal(local.copy(point)).x)
      } else {
        dog.growl()
        ui.growl()
        ui.hint(zone === 'nose' ? 'Mind his nose' : 'Mind his mouth')
      }
      // One reaction per press, not one on every move.
      drag = undefined
      return
    }
    const cheek = rig.face.node.worldToLocal(local.copy(point)).x
    // Don't count the distance across empty grass when re-entering the coat.
    const travel = dog.pet.held ? Math.hypot(dx, dy) : 0
    const amount = gesture === 'pat' ? 0.22 : Math.min(0.22, travel * 0.003)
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
      leg: 'Leg rubs',
      paw: 'Paw rubs',
    }
    ui.hint(hints[zone])
    if (dog.time - lastHeart > 0.55) {
      ui.heart(x, y)
      lastHeart = dog.time
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    ui.start()
    if (dog.fetch.aiming) {
      aim.down(e)
      return
    }
    player.stop()
    const { clientX: x, clientY: y } = e
    const hit = pick(x, y)
    if (onBall()) {
      if (dog.fetch.phase === 'ready') ui.fetchBall()
      return
    }
    drag = { id: e.pointerId, x, y, travel: 0 }
    if (hit) {
      if (distance(player, dog) > 1.94 && !detail(hit.zone)) {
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
      aim.move(e, dragUnit())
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
      if (drag.travel < 5) return // Allow a little movement during a tap.
      const hit = pick(x, y)
      if (hit) pet(hit, x, y, 'drag', dx, dy)
      else dog.pet.held = false
    } else if (drag.travel > 5) {
      const unit = dragUnit()
      player.look(dx * unit, dy * unit)
      canvas.style.cursor = 'grabbing'
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (aim.has(e.pointerId)) {
      if (aim.up(e)) ui.throwBall()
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
    aim.cancel()
    dog.pet.held = false
    drag = undefined
    canvas.style.cursor = 'grab'
  }
  canvas.addEventListener('lostpointercapture', (e) => {
    if (aim.has(e.pointerId) || e.pointerId === drag?.id) endDrag()
  })
  window.addEventListener('blur', endDrag)
}

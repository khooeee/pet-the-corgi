import { Camera, Raycaster, Vector2, Vector3 } from 'three'
import type { Model } from '../dog/model.ts'
import type { Zone } from '../dog/pelt.ts'
import type { Puppy } from './pack.ts'
import { Pack, distance } from './pack.ts'
import type { Walk } from './walk.ts'

export function pointer(
  canvas: HTMLCanvasElement,
  camera: Camera,
  rigs: Model[],
  pack: Pack,
  player: Walk,
  ui: {
    start: () => void
    heart: (x: number, y: number) => void
    call: (dog: Puppy) => void
    hint: (label: string) => void
  },
) {
  const ray = new Raycaster()
  const roots = rigs.map((d) => d.root)
  const ndc = new Vector2(),
    local = new Vector3()
  type Hit = { dog: Puppy; point: Vector3; zone: Zone }
  let drag: { id: number; x: number; y: number; travel: number; dog?: Puppy; far?: Puppy } | undefined
  let lastHeart = -1
  const pick = (x: number, y: number): Hit | undefined => {
    ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const hit = ray.intersectObjects(roots, true)[0]
    if (!hit) return
    let part = hit.object
    while (part.parent && !roots.includes(part as Model['root'])) part = part.parent
    const i = roots.indexOf(part as Model['root'])
    if (i < 0) return
    const rig = rigs[i],
      dog = pack.dogs[i]
    let zone: Zone = hit.object.userData.zone ?? 'head'
    if (zone === 'back') {
      rig.body.worldToLocal(local.copy(hit.point))
      if (local.z < -0.205) zone = 'rump'
      else if (dog.roll > 0.48 || local.y < -0.09) zone = 'belly'
    }
    return { point: hit.point, dog, zone }
  }
  const pet = (hit: Hit, x: number, y: number, dx: number, dy: number, amount: number) => {
    const { dog, point, zone } = hit
    pack.stroke(dog, zone, amount)
    const uniforms = rigs[dog.id].coat.uniforms
    uniforms.touch.value.copy(point)
    uniforms.stroke.value
      .set(dx, -dy, 0)
      .clampLength(0, 22)
      .multiplyScalar(0.0009)
      .applyQuaternion(camera.quaternion)
    const hints = {
      head: 'Head pats',
      ear: 'Ear scratches',
      belly: 'Belly rubs',
      back: 'Back scratches',
      rump: 'Wiggle time',
    }
    ui.hint(hints[zone])
    if (pack.time - lastHeart > 0.55) {
      ui.heart(x, y)
      lastHeart = pack.time
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    ui.start()
    player.stop()
    const { clientX: x, clientY: y } = e
    const hit = pick(x, y)
    drag = { id: e.pointerId, x, y, travel: 0 }
    if (hit) {
      if (distance(player, hit.dog) > 1.94) drag.far = hit.dog
      else {
        drag.dog = hit.dog
        pet(hit, x, y, 0, 0, 0.22)
      }
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    const { clientX: x, clientY: y } = e
    if (!drag) {
      canvas.style.cursor = pick(x, y) ? 'pointer' : 'grab'
      return
    }
    if (drag.id !== e.pointerId) return
    const dx = x - drag.x,
      dy = y - drag.y
    drag.travel += Math.hypot(dx, dy)
    drag.x = x
    drag.y = y
    if (drag.dog) {
      const hit = pick(x, y)
      if (hit?.dog === drag.dog) pet(hit, x, y, dx, dy, Math.min(0.22, Math.hypot(dx, dy) * 0.003))
    } else if (drag.travel > 5) {
      const unit = 1.65 / Math.max(430, Math.min(innerHeight, innerWidth))
      player.look(dx * unit, dy * unit)
      canvas.style.cursor = 'grabbing'
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.dog && drag.travel < 7) {
      if (drag.far) ui.call(drag.far)
      else {
        pick(e.clientX, e.clientY)
        const { origin, direction } = ray.ray
        if (direction.y < -0.008) {
          const d = Math.min(7, -origin.y / direction.y)
          player.go(origin.x + d * direction.x, origin.z + d * direction.z)
        }
      }
    }
    drag = undefined
    canvas.style.cursor = 'grab'
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined
  })
}

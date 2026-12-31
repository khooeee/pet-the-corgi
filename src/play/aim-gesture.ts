import type { Walk } from './walk.ts'
import type { Biscuit } from './biscuit.ts'

type Contact = Pick<PointerEvent, 'pointerId' | 'pointerType' | 'clientX' | 'clientY'>

// A click throws. A mouse drag or two fingers reposition the thrower.
// Once a gesture moves the player, lifting either finger must never fire a throw.
export function aimGesture(player: Walk, dog: Biscuit, pointAt: (x: number, y: number) => void) {
  const contacts = new Map<number, Contact>()
  let moving = false

  function down(e: Contact) {
    if (!contacts.size) moving = false
    contacts.set(e.pointerId, e)
    if (contacts.size > 1) moving = true
    else pointAt(e.clientX, e.clientY)
  }

  function move(e: Contact, unit: number) {
    const last = contacts.get(e.pointerId)
    if (!last) {
      if (!contacts.size && e.pointerType === 'mouse') pointAt(e.clientX, e.clientY)
      return
    }
    const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY
    if (e.pointerType === 'mouse' && !moving) {
      if (Math.hypot(dx, dy) < 6) return
      moving = true
    }
    contacts.set(e.pointerId, e)
    if (!moving) {
      pointAt(e.clientX, e.clientY)
      return
    }
    if (e.pointerType !== 'mouse' && contacts.size < 2) return
    const scale = unit / contacts.size
    player.look(dx * scale, 0)
    player.move(1, 0, -dy * scale * 2, dog)
  }

  function up(e: Contact) {
    if (!contacts.delete(e.pointerId) || !dog.fetch.aiming) return false
    if (moving && e.pointerType !== 'mouse') return false
    pointAt(e.clientX, e.clientY)
    return !moving
  }

  return { down, move, up, cancel: () => contacts.clear(), has: (id: number) => contacts.has(id) }
}

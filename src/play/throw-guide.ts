import { Vector2, Vector3, type Camera } from 'three'
import { clamp } from '../math.ts'
import type { Walker } from './biscuit.ts'
import type { Fetch } from './fetch.ts'

export function throwGuide(camera: Camera, player: Walker, game: Fetch) {
  const overlay = document.querySelector<SVGSVGElement>('#aim')!
  const trail = overlay.querySelector('path')!
  const marker = overlay.querySelector('g')!
  const cursor = new Vector2()
  const bounded = new Vector2()
  const point = new Vector3()
  let pointed = false

  function target() {
    // Leave enough room for Biscuit to turn with the ball in this fixed view.
    const edge = 0.94 - 0.105 * camera.projectionMatrix.elements[0] - 0.19 * (1 - game.overview)
    bounded.set(clamp(cursor.x, -edge, edge), cursor.y)
    game.path.aim(camera, bounded, player)
  }

  function pointAt(x: number, y: number) {
    cursor.set(2 * x / innerWidth - 1, clamp(1 - 2 * y / innerHeight, -1, 1))
    pointed = true
    target()
  }

  function nudge(dx: number, dy: number) {
    point.copy(game.landing).setY(0).project(camera)
    pointAt((point.x + 1) * innerWidth / 2 + dx, (1 - point.y) * innerHeight / 2 + dy)
  }

  function update() {
    if (!game.aiming) {
      overlay.style.display = 'none'
      pointed = false
      return
    }
    // Reproject a stationary cursor too, while the view rises or the window resizes.
    if (pointed) target()
    const x = () => ((1 + point.x) * innerWidth / 2).toFixed(1)
    const y = () => ((1 - point.y) * innerHeight / 2).toFixed(1)
    const interval = game.path.duration / 68
    let path = ''
    for (let i = 0; i <= 68; i++) {
      game.path.sample(interval * i, point)
      point.project(camera)
      path += (i ? 'L' : 'M') + x() + ' ' + y()
    }
    trail.setAttribute('d', path)
    point.copy(game.landing).setY(0).project(camera)
    const scale = clamp(innerWidth / 520, 0.8, 1) * (1.18 - game.path.range * 0.045)
    marker.setAttribute('transform', `translate(${x()} ${y()}) scale(${scale})`)
    overlay.style.display = 'block'
  }

  return { pointAt, nudge, update }
}

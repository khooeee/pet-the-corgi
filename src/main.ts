import { Scene, WebGLRenderer } from 'three'
import { pose } from './dog/animate.ts'
import { model } from './dog/model.ts'
import { viewpoint } from './play/camera.ts'
import { controls } from './play/controls.ts'
import { Pack } from './play/pack.ts'
import { pointer } from './play/pointer.ts'
import { Walk } from './play/walk.ts'
import { meadow } from './world/meadow.ts'

const splash = document.querySelector<HTMLElement>('#splash')!
async function run() {
  const canvas = document.querySelector('canvas')!
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new Scene()
  const player = new Walk()
  const pack = new Pack()
  const { camera, resize, update } = viewpoint()
  const small = matchMedia('(pointer:coarse)').matches
  const rigs = pack.dogs.map((d) => model(d.id))
  for (const rig of rigs) scene.add(rig.root)
  const landscape = document.querySelector<HTMLImageElement>('#landscape')!
  const wind = await meadow(scene, landscape.src, small)
  const ui = controls(pack, player)
  pointer(canvas, camera, rigs, pack, player, ui)

  function layout() {
    const pixels = small ? 1500000 : 3200000
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(pixels / (innerWidth * innerHeight))))
    renderer.setSize(innerWidth, innerHeight, false)
    resize(innerWidth, innerHeight)
  }
  window.addEventListener('resize', layout)
  layout()
  let previous = performance.now()
  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000))
    previous = now
    if (ui.paused()) return
    player.update(dt)
    pack.update(dt, player)
    ui.update()
    update(player, pack.friend.roll, dt)
    for (const [i, rig] of rigs.entries()) {
      const dog = pack.dogs[i]
      pose(rig, dog, pack.time, player)
      if (!dog.pet) rig.coat.uniforms.touch.value.set(0, -20, 0)
    }
    wind(camera, pack.time, pack.dogs)
    renderer.render(scene, camera)
  }
  frame(previous)
  renderer.setAnimationLoop(frame)
  splash.style.pointerEvents = 'none'
  splash.style.opacity = '0'
  setTimeout(() => splash.remove(), 550)
}

run().catch((error) => {
  console.error(error)
  splash.querySelector('span')!.textContent =
    'The meadow couldn’t load. Open this file in a browser with WebGL 2 and hardware acceleration enabled.'
})

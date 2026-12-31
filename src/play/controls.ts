import { type Biscuit, distance } from './biscuit.ts'
import type { Walk } from './walk.ts'
import type { throwGuide } from './throw-guide.ts'

export function controls(dog: Biscuit, player: Walk, aim: ReturnType<typeof throwGuide>) {
  const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
  const guide = document.querySelector<HTMLDialogElement>('#guide')!
  const audio = document.querySelector<HTMLAudioElement>('#ambience')!
  const warning = document.querySelector<HTMLAudioElement>('#growl')!
  const skid = document.querySelector<HTMLAudioElement>('#skid')!
  const message = document.querySelector<HTMLElement>('#tip')!
  let muted = false,
    started = false
  let until = 0,
    met = false,
    arrived = false
  const paused = () => guide.open || document.hidden
  function icon(id: string, href: string, title: string) {
    const b = button(id)
    b.querySelector('use')!.setAttribute('href', '#' + href)
    b.title = title
    b.setAttribute('aria-label', title)
  }
  const sync = () => {
    const play = started && !muted && !document.hidden
    icon('sound', play ? 'loud' : 'silent', play ? 'Mute sound' : 'Turn on sound')
    if (play)
      audio.play().catch(() => {
        if (audio.paused) icon('sound', 'silent', 'Turn on sound')
      })
    else {
      audio.pause()
      warning.pause()
      skid.pause()
    }
  }
  const start = () => {
    if (!started) {
      started = true
      sync()
    }
  }
  const hint = (label: string) => {
    const span = message.querySelector('span')!
    if (span.textContent !== label) span.textContent = label
    message.style.opacity = '1'
    until = dog.time + 1.3
    met = true
  }
  const heart = (x: number, y: number) => {
    const el = document.createElement('div')
    el.className = 'heart'
    el.setAttribute('aria-hidden', 'true')
    el.textContent = '♥'
    el.style.left = x + 'px'
    el.style.top = y - 20 + 'px'
    document.body.append(el)
    setTimeout(() => el.remove(), 1050)
  }
  function command(action: Biscuit['command'], label: string) {
    start()
    player.stop()
    player.pitch = -0.142
    dog.call(action)
    arrived = false
    hint(label)
  }
  function call() {
    command('stand', 'Biscuit is coming')
  }
  function sit() {
    if (dog.command === 'sit') command('stand', 'Stand up, Biscuit!')
    else command('sit', 'Sit, Biscuit!')
  }
  function roll() {
    if (dog.command === 'roll') command('stand', 'Good dog!')
    else command('roll', 'Roll over, Biscuit!')
  }
  function sploot() {
    if (dog.command === 'sploot') command('stand', 'Up you get, Biscuit!')
    else command('sploot', 'Sploot, Biscuit!')
  }
  function fetchBall() {
    if (dog.fetch.aiming) {
      dog.fetch.cancelAim()
      dog.arriving = !dog.resting
      hint('Throw cancelled')
      return
    }
    if (dog.fetch.active) {
      if (dog.fetch.phase === 'loose') dog.fetch.cancel()
      else call()
      return
    }
    start()
    player.target = undefined
    for (const key of player.keys) if (key.startsWith('Arrow')) player.keys.delete(key)
    player.pitch = -0.142
    dog.aimFetch(player)
    hint(matchMedia('(pointer:coarse)').matches ? 'Two fingers to move · One to throw' : 'WASD to walk · Drag to turn · Click to throw')
  }
  function throwBall() {
    player.stop()
    dog.throwBall()
    hint(dog.resting ? 'Biscuit is sleeping' : 'Fetch, Biscuit!')
  }
  function sound() {
    muted = !audio.paused
    started = true
    sync()
  }
  function playEffect(effect: HTMLAudioElement) {
    if (!started || muted || paused() || !effect.paused) return
    effect.currentTime = 0
    effect.play().catch(() => {})
  }
  const growl = () => playEffect(warning)
  function pet() {
    start()
    if (distance(dog, player) > 1.94) {
      call()
      return
    }
    dog.stroke(dog.roll > 0.5 ? 'belly' : 'ear', 0.45)
    hint(dog.roll > 0.5 ? 'Belly rubs' : 'Ear scratches')
    heart(innerWidth / 2, innerHeight * 0.43)
  }
  guide.onclick = (e) => {
    if (e.target !== guide) return
    const b = guide.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) guide.close()
  }
  button('help').onclick = () => {
    player.stop()
    guide.showModal()
  }
  button('sound').onclick = sound
  button('sit').onclick = sit
  button('roll').onclick = roll
  button('sploot').onclick = sploot
  button('fetch').onclick = fetchBall
  button('full').hidden = !document.fullscreenEnabled
  button('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      button('full').hidden = true
    }
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) icon('full', 'shrink', 'Exit full screen')
    else icon('full', 'expand', 'Enter full screen')
  })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('blur', () => player.stop())
  window.addEventListener('keyup', (e) => player.keys.delete(e.code))
  window.addEventListener('keydown', (e) => {
    if (paused() || e.metaKey || e.ctrlKey || e.altKey) return
    if (dog.fetch.aiming) {
      if (e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault()
        if (!e.repeat) e.code === 'Escape' ? fetchBall() : throwBall()
        return
      }
      if (e.code.startsWith('Arrow')) {
        e.preventDefault()
        const dx = Number(e.code === 'ArrowRight') - Number(e.code === 'ArrowLeft')
        const dy = Number(e.code === 'ArrowDown') - Number(e.code === 'ArrowUp')
        aim.nudge(dx * 16, dy * 12)
        return
      }
      if (e.code === 'KeyP') return
    }
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    const actions: Record<string, () => void> = {
      Space: sit,
      KeyM: sound,
      KeyR: roll,
      KeyX: sploot,
      KeyF: fetchBall,
      KeyP: pet,
    }
    if (e.code in actions) {
      e.preventDefault()
      if (!e.repeat) actions[e.code]()
    } else if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault()
      if (!e.repeat) player.keys.add(e.code)
      start()
    }
  })

  function toggle(id: string, on: boolean, text: string) {
    const b = button(id)
    const span = b.querySelector('span')!
    if (span.textContent === text && b.getAttribute('aria-pressed') === String(on)) return
    b.setAttribute('aria-pressed', String(on))
    if (id === 'fetch') {
      document.body.classList.toggle('aiming', dog.fetch.aiming)
      b.title = dog.fetch.aiming ? 'Cancel throw (Esc)' : on ? 'Stop fetch (F)' : 'Play fetch (F)'
    }
    span.textContent = text
  }
  let phase = dog.fetch.phase
  let lastSkid = dog.fetch.skid
  function update() {
    if (lastSkid !== dog.fetch.skid) {
      lastSkid = dog.fetch.skid
      if (lastSkid) playEffect(skid)
      else skid.pause()
    }
    const seated = dog.command === 'sit'
    const rolling = dog.command === 'roll'
    const stretched = dog.command === 'sploot'
    toggle('sit', seated, seated ? 'Stand up' : 'Sit down')
    toggle('roll', rolling, rolling ? 'Get up' : 'Roll over')
    toggle('sploot', stretched, stretched ? 'Get up' : 'Sploot')
    toggle('fetch', dog.fetch.active, dog.fetch.aiming ? 'Cancel' : dog.fetch.active ? 'Stop' : 'Fetch')
    if (phase !== dog.fetch.phase) {
      phase = dog.fetch.phase
      if (phase === 'return') hint('Bring it back!')
      if (phase === 'ready') {
        hint(dog.resting ? 'Biscuit is sleeping' : 'Tap the ball to aim again')
        arrived = true
      }
    }
    if (!arrived && dog.settled) {
      arrived = true
      if (met) hint(rolling ? 'Try a belly rub' : stretched ? 'Try a back scratch' : 'Drag to pet Biscuit')
    }
    if (!dog.fetch.aiming && met && dog.time > until && message.style.opacity !== '0') message.style.opacity = '0'
  }
  return { start, heart, hint, call, fetchBall, throwBall, aim, growl, paused, update }
}

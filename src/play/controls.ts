import { Pack, names, distance, type Puppy } from './pack.ts'
import type { Walk } from './walk.ts'

export function controls(pack: Pack, player: Walk) {
  const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
  const guide = document.querySelector<HTMLDialogElement>('#guide')!
  const dogs = document.querySelector<HTMLDialogElement>('#dogs')!
  const audio = document.querySelector<HTMLAudioElement>('audio')!
  const message = document.querySelector<HTMLElement>('#tip')!
  const portraits = dogs.querySelectorAll('img')
  let muted = false,
    started = false,
    selected = -1
  let until = 0,
    met = false,
    arrived = false,
    formerSit = false
  const paused = () => guide.open || dogs.open || document.hidden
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
    else audio.pause()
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
    until = pack.time + 1.3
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
  function call(dog: Puppy) {
    start()
    player.stop()
    player.pitch = -0.142
    pack.call(dog)
    arrived = false
    hint(names[dog.id] + ' is coming')
  }
  function sit() {
    start()
    player.sit()
    player.pitch = -0.142
    pack.call()
    hint(player.seated ? 'Sitting down' : 'Back on your feet')
  }
  function roll() {
    start()
    const dog = pack.friend
    const down = !dog.rolling
    if (down) call(dog)
    dog.rolling = down
    dog.resting = false
    dog.wait = 14
    hint(down ? 'Roll over, ' + names[dog.id] + '!' : 'Good dog!')
  }
  function sound() {
    muted = !audio.paused
    started = true
    sync()
  }
  function pet() {
    start()
    if (distance(pack.friend, player) > 1.94) {
      call(pack.friend)
      return
    }
    pack.stroke(pack.friend, pack.friend.rolling ? 'belly' : 'ear', 0.45)
    hint(pack.friend.rolling ? 'Belly rubs' : 'Ear scratches')
    heart(innerWidth / 2, innerHeight * 0.43)
  }
  const show = (dialog: HTMLDialogElement) => {
    player.stop()
    dialog.showModal()
  }
  for (const dialog of [guide, dogs]) {
    dialog.onclick = (e) => {
      if (e.target !== dialog) return
      const b = dialog.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close()
    }
  }
  button('pick').onclick = () => show(dogs)
  button('help').onclick = () => show(guide)
  button('sound').onclick = sound
  button('call').onclick = () => call(pack.friend)
  button('sit').onclick = sit
  button('roll').onclick = roll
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
  dogs.querySelectorAll('#pack button').forEach((b, i) => {
    b.addEventListener('click', () => {
      dogs.close()
      call(pack.dogs[i])
    })
  })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('blur', () => player.stop())
  window.addEventListener('keyup', (e) => player.keys.delete(e.code))
  window.addEventListener('keydown', (e) => {
    if (paused() || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
    const actions: Record<string, () => void> = {
      Space: sit,
      KeyM: sound,
      KeyC: () => call(pack.friend),
      KeyR: roll,
      KeyP: pet,
    }
    if (e.code in actions) {
      e.preventDefault()
      if (!e.repeat) actions[e.code]()
    } else if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault()
      player.keys.add(e.code)
      start()
    }
  })

  function toggle(id: string, on: boolean, text: string) {
    const b = button(id)
    if (b.getAttribute('aria-pressed') === String(on)) return
    b.setAttribute('aria-pressed', String(on))
    b.querySelector('span')!.textContent = text
  }
  function update() {
    const dog = pack.friend
    if (selected !== dog.id) {
      selected = dog.id
      const pick = button('pick')
      pick.querySelector('span')!.textContent = names[selected]
      pick.querySelector('img')!.src = portraits[selected].src
      pick.setAttribute('aria-label', names[selected] + ', choose a corgi')
    }
    if (formerSit !== player.seated) {
      if (!player.seated && player.moving) pack.call()
      formerSit = player.seated
    }
    toggle('sit', player.seated, player.seated ? 'Stand up' : 'Sit down')
    toggle('roll', dog.rolling, dog.rolling ? 'Get up' : 'Roll over')
    if (!dog.arriving && !arrived) {
      arrived = true
      if (met) hint(dog.rolling ? 'Try a belly rub' : 'Drag to pet ' + names[dog.id])
    }
    if (met && pack.time > until && message.style.opacity !== '0') message.style.opacity = '0'
  }
  return { start, heart, hint, call, paused, update }
}

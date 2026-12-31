import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MathUtils, Raycaster, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function visit(fps: number) {
  const dog = new Biscuit(), player = new Walk(), rig = model(), view = viewpoint()
  view.resize(fps === 20 ? 320 : 1280, 740)
  const { camera } = view
  function tick() {
    dog.update(1 / fps, player)
    view.update(player, dog)
    pose(rig, dog, camera.position)
  }
  return { dog, player, rig, camera, tick }
}

test('ears perk before a curious tilt, then Biscuit holds eye contact and gradually straightens', (t) => {
  for (const [fps, roll] of [[20, 0.1], [60, 0.5], [120, 0.96]]) {
    const rng = t.mock.method(Math, 'random', () => roll)
    const { dog, rig, camera, tick } = visit(fps)
    dog.call('sit')
    const head = rig.face.node
    let perked = false, finished = false, last = 0, held = 0, opposite = false
    const side = roll < 0.5 ? -1 : 1
    for (let i = 0; i < 18 * fps; i++) {
      tick()
      const { tilt, ears } = dog.curiosity
      if (ears > 0.4 && !tilt && !last && rig.face.ears.every(ear => ear.rotation.x > 0.02)) perked = true
      assert.ok(Math.abs(tilt - last) * fps < 2)
      if (tilt) {
        assert.ok(perked && dog.settled && !finished)
        if (Math.abs(tilt) >= MathUtils.degToRad(15)) {
          const direction = camera.position.clone().sub(head.getWorldPosition(new Vector3()))
          assert.ok(head.getWorldDirection(new Vector3()).angleTo(direction) < 0.025)
          const [a, b] = rig.face.eyes.map(eye => eye.open.getWorldPosition(new Vector3()).project(camera))
          const angle = Math.atan2(b.y - a.y, (b.x - a.x) * camera.aspect)
          assert.ok(Math.abs(angle - tilt) < 0.035 && Math.abs(angle) < MathUtils.degToRad(26))
          if (side * tilt < 0) opposite = true
          else if (last === tilt) held += 1 / fps
          for (const [j, ear] of rig.face.ears.entries()) {
            const tip = ear.localToWorld(new Vector3((2 * j - 1) * 0.079, 0.163, -0.01)).project(camera)
            assert.ok(Math.abs(tip.x) < 1 && tip.y < 1)
          }
        }
      }
      if (!ears && held) finished = true
      last = tilt
    }
    assert.ok(finished && held >= 1 && held <= 3 && !dog.curiosity.tilt)
    assert.equal(opposite, roll < 0.25)
    rng.mock.restore()
  }
})

test('both lower cheeks stay in front of the neck through a curious tilt', () => {
  for (const command of ['stand', 'sit'] as const) {
    const { dog, rig, camera, tick } = visit(60)
    dog.call(command)
    for (let i = 0; i < 270; i++) tick()
    dog.curiosity.focus = dog.curiosity.ears = 1
    for (const degrees of [-25, -15, 0, 15, 25]) {
      dog.curiosity.tilt = MathUtils.degToRad(degrees)
      pose(rig, dog, camera.position)
      rig.root.updateMatrixWorld()
      for (const side of [-1, 1]) {
        const cheek = rig.face.node.localToWorld(new Vector3(side * 0.075, -0.065, 0.025))
        const ray = new Raycaster(camera.position, cheek.sub(camera.position).normalize())
        const hit = ray.intersectObject(rig.root)[0]
        assert.equal(hit?.object.userData.zone, 'head', `${command} at ${degrees}°, cheek ${side}`)
      }
    }
  }
})

test('waiting with the ball encourages a tilt, but throwing takes priority', (t) => {
  t.mock.method(Math, 'random', () => 0.6)
  const times = []
  for (const aiming of [false, true]) {
    const { dog, player, tick, rig } = visit(60)
    for (let i = 0; i < 255; i++) tick()
    if (aiming) dog.aimFetch(player)
    for (let i = 0; i < 360 && dog.curiosity.tilt < 0.3; i++) tick()
    assert.ok(dog.curiosity.tilt > 0.29)
    times.push(dog.time)
    if (aiming) {
      const head = rig.face.node
      const held = dog.fetch.path.start.clone().sub(head.getWorldPosition(new Vector3()))
      assert.ok(head.getWorldDirection(new Vector3()).angleTo(held) < 0.04)
      dog.throwBall()
    } else dog.stroke('ear', 0.4)
    tick()
    assert.ok(dog.curiosity.tilt > 0.25)
    for (let i = 0; i < 25; i++) tick()
    assert.ok(!dog.curiosity.tilt && !dog.curiosity.ears)
    if (aiming) assert.ok(dog.fetch.outbound && dog.speed > 0.5)
    else assert.ok(dog.pet.ear > 0.1)
  }
  assert.ok(times[0] - times[1] > 1.5)
})

test('sleep and ground poses stay relaxed even when he has waited a long time', () => {
  for (const pose of ['roll', 'sploot', 'nap'] as const) {
    const { dog, player, tick } = visit(20)
    if (pose !== 'nap') dog.call(pose)
    else {
      for (let i = 0; i < 300; i++) tick()
      assert.ok(dog.resting)
      dog.aimFetch(player)
    }
    for (let i = 0; i < 400; i++) {
      tick()
      assert.ok(!dog.curiosity.ears && !dog.curiosity.tilt)
    }
  }
})

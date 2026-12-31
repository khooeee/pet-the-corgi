import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function setup(fps: number, wait = 2) {
  const dog = new Biscuit(), player = new Walk(), rig = model()
  const game = dog.fetch, head = rig.face.node
  function tick() {
    player.update(1 / fps, game.aiming ? dog : undefined)
    dog.update(1 / fps, player)
    pose(rig, dog)
  }
  for (let i = 0; i < 5 * fps; i++) tick()
  dog.aimFetch(player)
  for (let i = 0; i < wait * fps; i++) tick()
  function error() {
    const toHand = game.path.start.clone().sub(head.getWorldPosition(new Vector3()))
    return head.getWorldDirection(new Vector3()).angleTo(toHand)
  }
  return { dog, player, game, rig, tick, error }
}

test('the first cue brings Biscuit side-on with his gaze on the ball in under half a second', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, tick, error } = setup(fps, 0)
    const start = { x: dog.x, z: dog.z }, step = dog.step
    for (let i = 0; i < 0.4 * fps; i++) {
      const yaw = dog.yaw, look = dog.look
      tick()
      assert.ok(Math.abs(wrap(dog.yaw - yaw)) * fps < 5.3 && Math.abs(dog.look - look) * fps < 7.1)
    }
    assert.ok(distance(dog, start) > 0.24 && dog.step - step > 0.8)
    assert.ok(Math.abs(Math.cos(dog.yaw)) < 0.2 && error() < 0.04)
    for (let i = 0; i < 0.25 * fps; i++) tick()
    assert.ok(dog.pawSpeed < 0.04)
  }
})

test('he gets up promptly from a trick to watch the ball', () => {
  for (const command of ['sit', 'sploot', 'roll'] as const) {
    const dog = new Biscuit(), player = new Walk()
    dog.call(command)
    for (let i = 0; i < 360; i++) dog.update(1 / 60, player)
    assert.equal(dog[command], 1)
    dog.aimFetch(player)
    for (let i = 0; i < 78; i++) dog.update(1 / 60, player)
    assert.equal(dog[command], 0)
    assert.ok(Math.abs(Math.cos(dog.yaw)) < 0.2 && dog.pawSpeed < 0.05)
  }
})

test('when left behind he runs to the hand, then settles without chasing the marker', () => {
  for (const [fps, key] of [[20, 'KeyS'], [60, 'KeyA'], [120, 'KeyD']] as const) {
    const { dog, player, game, rig, tick, error } = setup(fps)
    player.keys.add(key)
    let running = 0
    for (let i = 0; i < 4.5 * fps; i++) {
      if (i === 3 * fps) player.stop()
      const before = distance(dog, game.path.start)
      tick()
      assert.ok(game.aiming && !game.outbound && !dog.curiosity.tilt)
      const [left, right] = rig.face.eyes.map(eye => eye.open.getWorldPosition(new Vector3()))
      assert.ok(Math.abs(left.y - right.y) < 0.001)
      if (dog.sprint > 0.45 && dog.speed > 1.8) {
        assert.ok(distance(dog, game.path.start) < before && error() < 0.15)
        running += 1 / fps
      }
    }
    assert.ok(running > 0.15 && distance(dog, player) < 1.5)
    assert.ok(dog.pawSpeed < 0.01 && Math.abs(Math.cos(dog.yaw)) < 0.2 && error() < 0.04)
  }
})

test('on release the muzzle leads while the hips rock back, then the shoulders speed up and ease out', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, game, rig, tick } = setup(fps)
    const head = rig.face.node, start = head.getWorldDirection(new Vector3())
    const yaw = dog.yaw
    dog.throwBall()
    for (let i = 1; i <= 0.55 * fps; i++) {
      const { look, yaw: previous } = dog
      tick()
      const rate = Math.abs(wrap(dog.yaw - previous)) * fps
      assert.ok(rate < 5 && Math.abs(dog.look - look) * fps < 7.6)
      for (const { foot, s } of rig.legs) {
        const across = rig.root.worldToLocal(foot.getWorldPosition(new Vector3())).x * s
        assert.ok(across > 0.02 && across < 0.16)
      }
      if (i === 0.1 * fps) {
        const gaze = head.getWorldDirection(new Vector3())
        assert.ok(start.angleTo(gaze) > 1 && gaze.y > 0.25)
        const sweep = Math.abs(wrap(dog.yaw - yaw))
        const hips = rig.body.localToWorld(new Vector3(0, 0, -0.33))
        assert.ok(hips.y < 0.235 && rig.root.worldToLocal(hips).z < -0.345)
        assert.ok(sweep > 0.12 && sweep < 0.3 && dog.speed < 0.1)
      }
      if (i === 0.2 * fps) assert.ok(rate > 4)
      if (i === 0.4 * fps) assert.ok(rate < 2 && Math.abs(rig.body.position.z) < 0.002)
    }
    const bearing = Math.atan2(game.landing.x - dog.x, game.landing.z - dog.z)
    assert.ok(Math.abs(wrap(dog.yaw - bearing)) < 0.1 && dog.speed > 1)
  }
})

test('he takes shorter turning steps and lines up before sprinting, even on a wide throw', (t) => {
  t.mock.method(Math, 'random', () => 0.7)
  for (const fps of [20, 60, 120]) {
    const starts = []
    for (const x of [-0.8, 0, 0.8]) {
      const { dog, player, game, tick } = setup(fps)
      const view = viewpoint()
      view.resize(1280, 720)
      view.update(player, dog)
      game.path.aim(view.camera, new Vector2(x, 1), player)
      dog.throwBall()
      let running = false, peak = 0, gathered = false
      for (let i = 1; i <= fps; i++) {
        tick()
        const bearing = Math.atan2(game.landing.x - dog.x, game.landing.z - dog.z)
        const error = Math.abs(wrap(dog.yaw - bearing))
        if (error > 0.4) peak = Math.max(peak, dog.pawSpeed)
        if (error < 0.4 && dog.pawSpeed < peak * 0.9) gathered = true
        if (!running && dog.speed > 1.4) {
          // A shallow turn can flow straight into the run. A bigger
          // sweep needs a slower step between the pivot and the sprint.
          if (x >= 0) assert.ok(gathered)
          assert.ok(error < 0.14 && Math.abs(dog.turnSpeed) < 2.5)
          starts.push(i / fps)
          running = true
        }
      }
      assert.ok(running && dog.sprint > 0.8 && dog.speed > 2.45)
    }
    assert.ok(starts[0] < starts[1] && starts[1] < starts[2])
  }
})

test('short forward and backward steps keep the same side facing the player and eyes on the ball', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, player, game, rig, tick, error } = setup(fps)
    const facing = dog.yaw
    for (const sign of [1, -1]) {
      const start = dog.x, step = dog.step
      const lifted = new Set<number>()
      for (let i = 0; i < 1.8 * fps; i++) {
        player.move(0, Math.sign(Math.sin(facing)) * sign, 0.33 / fps, dog)
        tick()
        assert.ok(!game.stepTurn && !game.outbound && error() < 0.09)
        assert.ok(Math.abs(wrap(dog.yaw - facing)) < 0.13)
        for (const [j, { foot }] of rig.legs.entries()) {
          if (foot.getWorldPosition(new Vector3()).y > 0.03) lifted.add(j)
        }
      }
      assert.ok((dog.x - start) * Math.sin(facing) * sign > 0.34)
      assert.ok(dog.speed * sign > 0.28 && dog.step - step > 1 && lifted.size === 4)
    }
  }
})

test('turning the view slowly keeps Biscuit beside the hand without swinging his shoulders away', () => {
  const { dog, player, tick, error } = setup(60)
  const facing = dog.yaw
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 180; i++) {
      player.look(direction * 0.2 / 60, 0)
      tick()
      assert.ok(Math.abs(wrap(dog.yaw + player.yaw - facing)) < 0.1)
      assert.ok(error() < 0.06)
    }
    assert.ok(dog.speed * direction > 0.15)
  }
})

test('a long sideways walk leads to one turn and forward strides instead of endless backing', () => {
  const { dog, player, game, tick, error } = setup(60)
  let turns = 0
  for (let i = 0; i < 9 * 60; i++) {
    const turning = game.stepTurn
    player.move(0, 1, 0.32 / 60, dog)
    tick()
    if (!turning && game.stepTurn) turns++
    if (i === 60) assert.ok(dog.speed < -0.25)
    if (i >= 8 * 60) assert.ok(dog.speed > 0.25 && error() < 0.06)
  }
  assert.equal(turns, 1)
})

test('he turns promptly for a change of depth without speeding up his short steps', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, player, tick, error } = setup(fps)
    const yaw = dog.yaw
    player.move(-1, 0, 0.5, dog)
    for (let i = 1; i <= 2 * fps; i++) {
      tick()
      assert.ok(Math.abs(dog.speed) <= dog.walkSpeed)
      if (i === 0.35 * fps) assert.ok(Math.abs(wrap(dog.yaw - yaw)) > 1.2)
    }
    assert.ok(Math.abs(wrap(dog.yaw - yaw)) < 0.05 && error() < 0.05)
  }
})

test('on a fast pass he rocks back over a planted paw, swings round and slows to line up', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, player, game, rig, tick, error } = setup(fps)
    for (const key of ['KeyD', 'KeyA']) {
      player.keys.add(key)
      const before = dog.yaw
      let backing = false, forward = false, lag = false, frames = 0, locked = 0
      let anchor: Vector3 | undefined, start: { x: number; z: number } | undefined
      for (let i = 0; i < 4 * fps; i++) {
        if (i === fps) player.stop()
        const { x, z, yaw, look } = dog
        tick()
        const turning = game.stepTurn
        assert.ok(distance({ x, z }, dog) * fps < (turning ? 1.25 : 0.8) && distance(player, dog) >= 0.73)
        const rate = Math.abs(wrap(yaw - dog.yaw)) * fps
        assert.ok(rate < (turning ? 4.5 : 2.5))
        assert.ok(Math.abs(dog.look) <= 1.3 && Math.abs(dog.look - look) * fps < (turning ? 7 : 4.7))
        if (dog.speed < -0.3 && !start) backing = true
        if (error() > 0.4) lag = true
        if (!turning) continue
        const time = ++frames / fps
        if (time === 0.1) assert.ok(rate < 1.5 && rig.body.position.z < -0.025)
        if (time === 0.5) assert.ok(rate > 3.5 && Math.abs(rig.body.position.z) < 0.002)
        if (time === 0.85) assert.ok(rate < 2.1 && dog.speed < 0.35)
        if (time >= 0.45) assert.ok(error() < 0.16)
        start ??= { x, z }
        if (dog.speed > 0.4 && Math.abs(wrap(dog.yaw - before)) > 2) forward = true
        for (const { foot, front, s, hip, anchor: joint } of rig.legs) {
          if (!front && time <= 0.2) assert.ok(Math.abs(hip.position.y - joint.y) < 0.035)
          const point = foot.getWorldPosition(new Vector3())
          const across = rig.root.worldToLocal(point.clone()).x * s
          assert.ok(across > 0.02 && across < 0.16)
          if (front && s === Math.sign(dog.turnSpeed) && time >= 0.05 && time <= 0.15) {
            anchor ??= point
            assert.ok(anchor.distanceTo(point) < 0.001 && point.y < 0.019)
            locked++
          }
        }
      }
      assert.ok(lag && backing && forward && start && locked >= 3)
      assert.ok(frames / fps > 0.9 && frames / fps < 1.1)
      assert.ok(distance(start, dog) > 0.2 && Math.abs(wrap(dog.yaw - before)) > 2.6)
      assert.ok(!game.stepTurn && game.aiming && dog.pawSpeed < 0.01 && error() < 0.05)
    }
  }
})

test('release, cancellation or a new trick can interrupt a turn or a catch-up run', () => {
  for (const key of ['KeyD', 'KeyS']) for (const action of ['throw', 'cancel', 'sit']) {
    const { dog, player, game, tick } = setup(60)
    player.keys.add(key)
    for (let i = 0; i < 60; i++) tick()
    assert.ok(key === 'KeyD' ? game.stepTurn : dog.sprint > 0.5)
    player.stop()
    if (action === 'throw') dog.throwBall()
    else if (action === 'cancel') game.cancelAim()
    else dog.call('sit')
    assert.ok(!game.watch && !game.aiming)
    if (action === 'cancel') {
      const speed = dog.pawSpeed
      tick()
      assert.equal(game.phase, 'idle')
      assert.ok(dog.pawSpeed < speed)
      continue
    }
    if (action === 'throw') assert.ok(game.outbound && game.ball.equals(game.path.start))
    for (let i = 0; i < 900 && !dog.settled; i++) tick()
    assert.ok(dog.settled && (action === 'throw' ? game.phase === 'ready' : dog.sit === 1))
  }
})

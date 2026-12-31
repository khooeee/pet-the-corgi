import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { aimGesture } from '../src/play/aim-gesture.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function setup(width = 1280, height = 720, yaw = 0) {
  const player = new Walk(), dog = new Biscuit(), view = viewpoint()
  const game = dog.fetch
  player.yaw = yaw
  view.resize(width, height)
  function advance(frames = 1) {
    for (let i = 0; i < frames; i++) {
      player.update(1 / 60, game.aiming ? dog : undefined)
      dog.update(1 / 60, player)
      view.update(player, dog)
    }
  }
  advance(480)
  dog.aimFetch(player)
  advance(120)
  return { player, dog, game, advance, camera: view.camera }
}

test('the marker follows the cursor on the grass and stays in view at both range limits', () => {
  for (const [w, h, yaw] of [[320, 740, 1.7], [1366, 768, -0.7], [844, 390, 0]]) {
    const { game, camera, player } = setup(w, h, yaw)
    const { path } = game
    const point = new Vector3()
    for (const x of [-0.85, 0, 0.85]) {
      let range = 0, peak = 0
      for (const y of [-1, 0, 1]) {
        path.aim(camera, new Vector2(x, y), player)
        const marker = point.copy(path.landing).setY(0).project(camera)
        assert.ok(Math.abs(marker.x - x) < 1e-6 && Math.abs(marker.y) < 1)
        if (!x && !y) assert.ok(Math.abs(marker.y) < 1e-6)
        assert.ok(path.range >= 2.19 && path.range <= 7.21 && path.range >= range - 1e-6)
        path.sample(path.flight / 2, point)
        assert.ok(point.y >= peak - 1e-6)
        range = path.range
        peak = point.y
        for (let i = 0; i <= 68; i++) {
          path.sample(path.duration * i / 68, point)
          point.project(camera)
          assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1)
        }
      }
    }
  }
})

test('Biscuit stands side-on watching the held ball, not the cursor, until release or cancellation', () => {
  const rig = model(), head = rig.face.node
  for (const [width, yaw] of [[320, 1.7], [1280, 0], [844, -2.9]]) {
    const { game, player, dog, camera, advance } = setup(width, 740, yaw)
    const start = { x: dog.x, z: dog.z }
    for (const x of [0.6, -0.6]) {
      game.path.aim(camera, new Vector2(x, 0.35), player)
      advance(120)
      pose(rig, dog, camera.position)
      const toBall = game.path.start.clone().sub(head.getWorldPosition(new Vector3()))
      assert.ok(game.aiming && game.anticipation > 0.99)
      assert.ok(Math.abs(Math.cos(dog.yaw + yaw)) < 0.2)
      assert.ok(head.getWorldDirection(new Vector3()).angleTo(toBall) < 0.045)
      assert.ok(Math.abs(rig.tail.localToWorld(new Vector3(0, 0, -0.1)).project(camera).x) < 1)
      assert.ok(distance(dog, start) < 0.01)
    }
    game.cancelAim()
    dog.throwBall()
    assert.equal(game.phase, 'idle')
  }
})

test('a throw follows the preview through both bounces, then stops at the marker', () => {
  const { game, camera, player, dog, advance } = setup()
  const { path } = game
  path.aim(camera, new Vector2(-0.65, 0.1), player)
  const preview = Array.from({ length: 100 }, (_, i) => {
    const point = new Vector3()
    path.sample(i / 60, point)
    return point
  })
  const marker = game.landing.clone()
  dog.throwBall()
  for (const point of preview) {
    assert.ok(game.ball.distanceTo(point) < 1e-6)
    advance()
  }
  assert.ok(game.ball.equals(marker))
})

test('walking and turning carry the throw while Biscuit catches up with the player', () => {
  const { game, player, dog, camera, advance } = setup()
  const start = { x: dog.x, z: dog.z }
  game.path.aim(camera, new Vector2(0.26, 0.32), player)
  const hand = game.path.start.clone().project(camera)
  const ring = game.landing.clone().project(camera)
  player.keys.add('KeyW')
  advance(90)
  assert.ok(player.z < -0.5 && distance(player, dog) >= 0.73)
  player.stop()
  player.keys.add('KeyA')
  advance(100)
  player.stop()
  player.look(1.1, 0)
  advance(150)
  assert.ok(player.x < -2 && distance(start, dog) > 1)
  advance(360)
  assert.ok(distance(player, dog) < 1.6 && dog.pawSpeed < 0.01)
  assert.ok(hand.distanceTo(game.path.start.clone().project(camera)) < 1e-6)
  assert.ok(ring.distanceTo(game.landing.clone().project(camera)) < 1e-6)
  assert.ok(Math.abs(Math.abs(wrap(dog.yaw + player.yaw)) - Math.PI / 2) < 0.2)
  const release = game.path.start.clone()
  dog.throwBall()
  assert.ok(game.ball.equals(release))
  advance(1200)
  assert.ok(game.phase === 'ready' && distance(player, dog) < 1.4)
})

test('mouse drags and two fingers move the player without throwing, one finger and clicks still throw', () => {
  const { dog, player } = setup()
  let point = [0, 0]
  const aim = aimGesture(player, dog, (x, y) => { point = [x, y] })
  const mouse = { pointerId: 1, pointerType: 'mouse', clientX: 200, clientY: 300 }
  const touch = { ...mouse, pointerType: 'touch', pointerId: 2 }
  const second = { ...touch, pointerId: 3 }
  for (const e of [mouse, touch]) {
    const previous = { x: player.x, z: player.z, yaw: player.yaw }
    aim.down(e)
    if (e === touch) aim.down(second)
    const moved = { ...e, clientX: 150, clientY: 220 }
    aim.move(moved, 0.002)
    if (e === touch) assert.ok(!aim.up(second))
    assert.ok(!aim.up(moved))
    assert.ok(distance(player, previous) > 0.1 && player.yaw !== previous.yaw)
    aim.down(e)
    const release = e === touch ? moved : mouse
    aim.move(release, 0.002)
    assert.ok(aim.up(release))
    assert.deepEqual(point, [release.clientX, release.clientY])
  }
  aim.down(touch)
  aim.cancel()
  assert.ok(!aim.up(touch))
})

test('the view holds at release through pickup, return and delivery even on a quick throw', (t) => {
  for (const frames of [2, 90]) {
    const { dog, player, game, camera, advance } = setup()
    game.cancelAim()
    advance(120)
    player.keys.add('KeyD')
    dog.aimFetch(player)
    advance(frames)
    player.stop()
    game.path.aim(camera, new Vector2(-0.65, 0.7), player)
    const atRelease = camera.matrixWorld.clone()
    const rng = t.mock.method(Math, 'random', () => 0.1)
    dog.throwBall()
    rng.mock.restore()
    for (let i = 0; i < 960; i++) {
      advance()
      assert.ok(camera.matrixWorld.equals(atRelease))
    }
    assert.equal(game.phase, 'ready')
    dog.call('sit')
    advance(120)
    assert.ok(camera.position.y < 0.5)
  }
})

test('distance sets the gait and only a long sprint can overshoot, turn back and retrieve', (t) => {
  for (const [y, roll, speed, overrun] of [
    [-1, 0, 0.66, false], [0.21, 0, 1.35, false], [1, 0.9, 2.65, false], [1, 0.1, 2.65, true],
  ] as const) {
    const { game, player, camera, dog, advance } = setup()
    game.path.aim(camera, new Vector2(0, y), player)
    const rolls = [roll, 0.8]
    const rng = t.mock.method(Math, 'random', () => rolls.shift() ?? 0.5)
    dog.throwBall()
    rng.mock.restore()
    let peak = 0, sprint = 0, trot = 0, passed = false, recovered = false, pickedUp = false
    for (let i = 0; game.active && i < 900; i++) {
      advance()
      if (game.phase === 'chase') {
        peak = Math.max(peak, dog.speed)
        sprint = Math.max(sprint, dog.sprint)
        trot = Math.max(trot, dog.trot)
        // He now pivots at the front feet instead of running a full body length beyond it.
        if (dog.z < game.landing.z - 0.2) passed = true
      }
      if (game.phase === 'recover') recovered = true
      if (game.phase === 'pickup') {
        // Pass through the bite position instead of waiting there for the entire pickup.
        assert.ok(dog.speed > 0.1)
        if (Math.abs(distance(dog, game.landing) - 0.4) < 0.025) pickedUp = true
      }
    }
    assert.ok(Math.abs(peak - speed) < 0.04)
    assert.equal(trot > 0.9, speed > dog.walkSpeed)
    assert.equal(sprint > 0.9, speed > 2)
    assert.equal(passed, overrun)
    assert.equal(recovered, overrun)
    assert.ok(pickedUp && game.phase === 'ready' && distance(dog, player) < 1.4)
  }
})

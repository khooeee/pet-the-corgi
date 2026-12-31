import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { wrap } from '../src/math.ts'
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

test('Biscuit watches the target without chasing it until release and a cancelled throw stays cancelled', () => {
  const { game, player, dog, camera, advance } = setup()
  const start = { x: dog.x, z: dog.z }
  for (const x of [0.6, -0.6]) {
    game.path.aim(camera, new Vector2(x, 0.35), player)
    advance(120)
    const target = Math.atan2(game.landing.x - dog.x, game.landing.z - dog.z)
    assert.ok(game.aiming && game.anticipation > 0.99)
    assert.ok(Math.abs(wrap(target - dog.yaw - dog.look)) < 0.04)
    assert.ok(distance(dog, start) < 0.01)
  }
  game.cancelAim()
  dog.throwBall()
  assert.equal(game.phase, 'idle')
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

test('distance sets the gait and only a long sprint can overshoot, turn back and retrieve', (t) => {
  for (const [y, roll, speed, overrun] of [
    [-1, 0, 0.66, false], [0.21, 0, 1.35, false], [1, 0.9, 2.65, false], [1, 0.1, 2.65, true],
  ] as const) {
    const { game, player, camera, dog, advance } = setup()
    game.path.aim(camera, new Vector2(0, y), player)
    const rng = t.mock.method(Math, 'random', () => roll)
    dog.throwBall()
    rng.mock.restore()
    let peak = 0, sprint = 0, trot = 0, passed = false, recovered = false, pickedUp = false
    for (let i = 0; game.active && i < 900; i++) {
      advance()
      if (game.phase === 'chase') {
        peak = Math.max(peak, dog.speed)
        sprint = Math.max(sprint, dog.sprint)
        trot = Math.max(trot, dog.trot)
        if (dog.z < game.landing.z - 0.65) passed = true
      }
      if (game.phase === 'recover') recovered = true
      if (game.phase === 'pickup') {
        assert.ok(Math.abs(distance(dog, game.landing) - 0.4) < 0.025)
        pickedUp = true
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

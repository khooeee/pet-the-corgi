import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Raycaster, Scene, Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'
import { tennisBall } from '../src/world/ball.ts'

test('a throw bounces, reaches the mouth, and comes back into tapping range for another round', () => {
  const rig = model()
  for (const [width, height, fps] of [[320, 740, 20], [1366, 768, 60], [844, 390, 120]]) {
    const dog = new Biscuit()
    const player = new Walk()
    const view = viewpoint()
    view.resize(width, height)
    const game = dog.fetch
    const toy = tennisBall(new Scene(), game)
    assert.ok(!toy.ball.visible)
    function advance() {
      dog.update(1 / fps, player)
      view.update(player, dog)
      pose(rig, dog, view.camera.position)
      toy.update()
      toy.ball.updateMatrixWorld()
    }
    dog.call('roll')
    for (let i = 0; i < 5 * fps; i++) advance()
    assert.equal(dog.roll, 1)
    for (let round = 0; round < 2; round++) {
      dog.aimFetch(player)
      for (let i = 0; i < fps; i++) advance()
      dog.throwBall()
      const phases = new Set<string>()
      let peak = 0, bounce = 0, dipped = false
      for (let i = 0; i < 15 * fps && game.active; i++) {
        advance()
        phases.add(game.phase)
        assert.ok(toy.ball.visible && game.ball.y >= game.radius - 1e-6)
        const point = game.ball.clone().project(view.camera)
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1)
        if (i < fps * 0.65) peak = Math.max(peak, game.ball.y)
        if (i > fps * 0.7 && i < fps) bounce = Math.max(bounce, game.ball.y)
        if (game.phase === 'pickup' && game.bend > 0.98) {
          const nose = rig.face.node.localToWorld(new Vector3(0, -0.04, 0.22))
          assert.ok(nose.distanceTo(game.landing) < 0.13)
          dipped = true
        }
        if (game.phase === 'return') {
          const at = rig.face.node.worldToLocal(game.ball.clone())
          assert.ok(Math.abs(at.x) < 0.002 && at.y < -0.08 && at.z > 0.19 && at.z < 0.24)
          assert.ok(!rig.face.tongue.visible && rig.face.jaw.rotation.x > 0.25)
        }
      }
      assert.ok(peak > 0.6 && bounce > 0.12 && bounce < 0.25 && dipped)
      assert.deepEqual([...phases], ['chase', 'pickup', 'return', 'offer', 'drop', 'ready'])
      assert.ok(distance(player, dog) < 1.4 && distance(player, game.ball) < 1.15)
      assert.equal(game.ball.y, game.radius)
      const screen = game.ball.clone().project(view.camera)
      const ray = new Raycaster()
      ray.setFromCamera(new Vector2(screen.x, screen.y), view.camera)
      assert.ok(ray.intersectObject(toy.ball).length > 0)
      const returned = toy.ball.position.clone()
      dog.aimFetch(player)
      advance()
      assert.ok(toy.ball.position.equals(game.path.start))
      game.cancelAim()
      advance()
      assert.ok(game.phase === 'ready' && toy.ball.visible && toy.ball.position.equals(returned))
    }
  }
})

test('Biscuit reaches down in stride, scoops at contact and starts back while lifting the ball', (t) => {
  const rig = model()
  for (const [fps, x, y, roll] of [[20, 0, -1, 0.9], [60, 0.45, 0.21, 0.9], [120, 0, 1, 0.9], [60, 0, 1, 0.1]]) {
    const player = new Walk(), dog = new Biscuit(), view = viewpoint()
    const game = dog.fetch
    const dt = 1 / fps
    view.resize(1280, 720)
    const advance = () => {
      dog.update(dt, player)
      view.update(player, dog)
      pose(rig, dog, view.camera.position)
    }
    for (let i = 0; i < 5 * fps; i++) advance()
    dog.aimFetch(player)
    for (let i = 0; i < fps; i++) advance()
    game.path.aim(view.camera, new Vector2(x, y), player)
    for (let i = 0; i < fps; i++) advance()
    const rng = t.mock.method(Math, 'random', () => roll)
    dog.throwBall()
    rng.mock.restore()

    let reaching = 0, scooping = 0, lifting = false
    let peak = 0, slowing = 0, lowering = 0
    for (let i = 0; i < 8 * fps; i++) {
      const prev = { x: dog.x, z: dog.z, speed: dog.speed, bend: game.bend }
      advance()
      const mouth = rig.face.node.localToWorld(new Vector3(0, -0.107, 0.213))
      const chest = rig.body.localToWorld(new Vector3(0, 0, 0.2))
      if (game.phase === 'return') {
        for (const { foot, s } of rig.legs) {
          const paw = rig.root.worldToLocal(foot.getWorldPosition(new Vector3()))
          assert.ok(paw.x * s > 0 && paw.x * s < 0.16)
        }
        if (game.bend === 0) break
        if (game.ball.y > 0.14 && (Math.abs(dog.turnSpeed) > 0.5 || dog.speed > 0.5)) lifting = true
      } else if (game.phase === 'pickup') {
        assert.ok(distance(prev, dog) > 0.1 * dt)
        assert.ok(mouth.distanceTo(game.ball) < game.radius)
        assert.ok(game.ball.y >= game.radius && game.ball.y < 0.07)
        // Most of the dip comes from the forelegs, not a steep head tilt.
        const hips = rig.body.localToWorld(new Vector3(0, 0, -0.33))
        assert.ok(chest.y < 0.16 && hips.y > 0.245)
        assert.ok(Math.abs(rig.face.node.rotation.x) < 0.36)
        for (const { front, foot, shin } of rig.legs) {
          if (!front) continue
          const paw = foot.getWorldPosition(new Vector3())
          assert.ok(paw.y >= 0.017 && paw.y < 0.025 && shin.rotation.x < -1.5)
        }
        scooping += dt
      } else {
        assert.equal(game.grip, 0)
        if (game.phase === 'chase' && !game.skid) {
          peak = Math.max(peak, dog.speed)
          if (prev.speed > dog.speed && game.bend > 0) {
            assert.ok(prev.speed - dog.speed < 4 * dt)
            slowing += dt
          }
          if (game.bend > prev.bend) {
            assert.ok(game.bend - prev.bend < 2.5 * dt)
            lowering += dt
          }
        }
        if (!game.skid && distance(dog, game.landing) > 0.49 && mouth.y < 0.19 && chest.y < 0.23 && rig.face.jaw.rotation.x > 0.25) {
          assert.ok(distance(prev, dog) > 0.4 * dt)
          reaching += dt
        }
      }
    }
    assert.ok(peak > 0.6 && slowing >= 0.3 && lowering > 0.4)
    assert.ok(reaching >= 0.08 && scooping > 0 && scooping < 0.15 && lifting)
  }
})

test('stopping fetch during the reach eases Biscuit upright without grabbing the ball', () => {
  const player = new Walk(), dog = new Biscuit()
  dog.aimFetch(player)
  dog.throwBall()
  for (let i = 0; i < 600 && dog.fetch.bend < 0.6; i++) dog.update(1 / 60, player)
  const lowered = dog.fetch.bend
  assert.ok(lowered >= 0.6 && !dog.fetch.grip)
  dog.call()
  dog.update(1 / 60, player)
  assert.ok(dog.fetch.bend > 0 && dog.fetch.bend < lowered)
  for (let i = 0; i < 30; i++) dog.update(1 / 60, player)
  assert.equal(dog.fetch.bend, 0)
  assert.equal(dog.fetch.grip, 0)
})

test('Biscuit follows the drop, then looks up at the player until the next throw', () => {
  const rig = model()
  const head = rig.face.node
  const gaze = () => head.getWorldDirection(new Vector3())
  for (const aimFrames of [2, 90]) {
    const dog = new Biscuit(), player = new Walk(), view = viewpoint()
    view.resize(390, 844)
    player.yaw = 1.3
    function advance(frames = 1) {
      for (let i = 0; i < frames; i++) {
        dog.update(1 / 60, player)
        view.update(player, dog)
        pose(rig, dog, view.camera.position)
      }
    }
    advance(480)
    dog.aimFetch(player)
    advance(aimFrames)
    dog.throwBall()
    for (let i = 0; i < 900 && dog.fetch.active; i++) advance()
    assert.equal(dog.fetch.phase, 'ready')
    assert.ok(gaze().y < -0.18)
    const ball = dog.fetch.ball.clone()
    advance(18)
    assert.ok(dog.fetch.expectant > 0 && dog.fetch.expectant < 1)
    advance(40)
    const toPlayer = view.camera.position.clone().sub(head.getWorldPosition(new Vector3()))
    assert.ok(gaze().angleTo(toPlayer) < 0.03 && gaze().y > 0.18)
    assert.ok(rig.face.ears.every((ear) => ear.rotation.x > 0.1))
    const wag = Array.from({ length: 60 }, () => {
      advance()
      assert.ok(gaze().angleTo(toPlayer) < 0.03)
      return rig.tail.rotation.y
    })
    assert.ok(Math.min(...wag) < -0.3 && Math.max(...wag) > 0.3)
    dog.growl()
    advance(20)
    assert.ok(rig.face.teeth.visible && gaze().angleTo(toPlayer) < 0.03)
    assert.ok(dog.fetch.ball.equals(ball))
    dog.aimFetch(player)
    advance(30)
    assert.equal(dog.fetch.expectant, 0)
    assert.ok(gaze().y < 0.1)
  }
})

test('calling or choosing another trick ends fetch, even while carrying the ball', () => {
  const player = new Walk()
  const dog = new Biscuit()
  dog.aimFetch(player)
  dog.throwBall()
  dog.call()
  assert.ok(!dog.fetch.active)
  dog.aimFetch(player)
  dog.throwBall()
  for (let i = 0; i < 600 && dog.fetch.phase !== 'return'; i++) dog.update(1 / 60, player)
  assert.equal(dog.fetch.grip, 1)
  dog.call('sit')
  assert.equal(dog.fetch.grip, 0)
  for (let i = 0; i < 480; i++) dog.update(1 / 60, player)
  assert.ok(dog.settled && dog.sit === 1 && !dog.fetch.active)
})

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

import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function overrun(t: TestContext, side: number, fps: number, headStart = false) {
  const dog = new Biscuit(), player = new Walk(), view = viewpoint()
  const advance = () => dog.update(1 / fps, player)
  view.resize(1280, 720)
  for (let i = 0; i < 6 * fps; i++) advance()
  dog.aimFetch(player)
  if (headStart) {
    player.x = dog.x
    player.z = dog.z + 4.1
  }
  for (let i = 0; i < fps; i++) advance()
  view.update(player, dog)
  dog.fetch.path.aim(view.camera, new Vector2(side, 0.9), player)
  for (let i = 0; i < fps; i++) advance()
  const rng = t.mock.method(Math, 'random', () => 0.1)
  dog.throwBall()
  rng.mock.restore()
  for (let i = 0; i < 5 * fps && !dog.fetch.skid; i++) advance()
  assert.ok(dog.fetch.skid && dog.speed > 1.5 && dog.speed < 2.1 && dog.fetch.bend > 0.5)
  return { dog, advance }
}

test('forepaws brake first, hips slide a quarter turn and Biscuit keeps watching the ball', (t) => {
  const rig = model()
  for (const [side, fps] of [[-0.45, 20], [0.45, 60], [-0.45, 120]]) {
    const { dog, advance } = overrun(t, side, fps)
    const { landing } = dog.fetch
    const { yaw: incoming, x: startX, z: startZ } = dog
    const across = (p: Vector3) => (p.x - startX) * Math.cos(incoming) - (p.z - startZ) * Math.sin(incoming)
    const pawMidpoint = (front: boolean) => {
      const [a, b] = rig.legs.filter((leg) => leg.front === front)
      return a.foot.getWorldPosition(new Vector3()).lerp(b.foot.getWorldPosition(new Vector3()), 0.5)
    }
    let frames = 0, braced = false, sideways = false
    let previous: Vector3 | undefined
    while (dog.fetch.skid && frames++ < 2 * fps) {
      const { brace, rear, bank } = dog.fetch.skid
      pose(rig, dog)
      const head = rig.face.node
      const toBall = dog.fetch.ball.clone().sub(head.getWorldPosition(new Vector3()))
      assert.ok(head.getWorldDirection(new Vector3()).angleTo(toBall) < 0.04)
      const front = pawMidpoint(true)
      const turn = Math.abs(wrap(dog.yaw - incoming))
      if (brace > 0.99) {
        assert.ok(Math.abs(front.y - 0.018) < 0.001 && Math.abs(across(front)) < 0.005)
        if (rear < 0.1 && turn < 0.1) braced = true
        if (rear === 1) assert.ok(Math.abs(pawMidpoint(false).y - 0.018) < 0.001)
      }
      if (previous && Math.abs(turn - Math.PI / 2) < 0.06) {
        sideways = true
        assert.ok(brace > 0.85 && bank * side < 0)
        assert.ok(distance(previous, front) * fps < 0.35 && Math.abs(across(front)) < 0.02)
        assert.ok(across(pawMidpoint(false)) * Math.sign(side) > 0.51)
      }
      previous = front
      const { x, z, yaw } = dog
      advance()
      assert.ok(distance(dog, { x, z }) * fps > 0.2)
      assert.ok(Math.abs(wrap(dog.yaw - yaw)) * fps < 3.5)
    }
    assert.ok(braced && sideways && frames / fps < 1.25)
    assert.equal(dog.fetch.phase, 'recover')
    assert.ok(Math.abs(wrap(dog.yaw - Math.atan2(landing.x - dog.x, landing.z - dog.z))) < 0.05)
    for (let i = 0; i < 2 * fps && !dog.fetch.grip; i++) {
      const bend = dog.fetch.bend
      advance()
      assert.ok(dog.fetch.bend >= bend)
    }
    assert.ok(dog.fetch.grip > 0)
  }
})

test('walking back while aiming gives Biscuit a head start but he still lets the ball land before sliding', (t) => {
  const { dog } = overrun(t, 0, 20, true)
  assert.ok(dog.fetch.ball.equals(dog.fetch.landing))
})

test('a new cue interrupts the skid and releases the braced pose', (t) => {
  const { dog, advance } = overrun(t, 0.6, 60)
  for (let i = 0; i < 12; i++) advance()
  assert.equal(dog.fetch.skid?.brace, 1)
  dog.call('sit')
  assert.equal(dog.fetch.skid, undefined)
  for (let i = 0; i < 16 * 60; i++) advance()
  assert.ok(dog.settled && dog.sit === 1)
})

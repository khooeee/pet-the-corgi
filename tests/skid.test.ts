import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { wrap } from '../src/math.ts'
import { Biscuit, distance } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function overrun(t: TestContext, side: number, fps: number) {
  const dog = new Biscuit(), player = new Walk(), view = viewpoint()
  const advance = () => dog.update(1 / fps, player)
  view.resize(1280, 720)
  for (let i = 0; i < 6 * fps; i++) advance()
  dog.aimFetch(player)
  for (let i = 0; i < fps; i++) advance()
  view.update(player, dog)
  dog.fetch.path.aim(view.camera, new Vector2(side, 0.9), player)
  for (let i = 0; i < fps; i++) advance()
  const rng = t.mock.method(Math, 'random', () => 0.1)
  dog.throwBall()
  rng.mock.restore()
  for (let i = 0; i < 5 * fps && !dog.fetch.skid; i++) advance()
  assert.ok(dog.fetch.skid && dog.speed > 2.4)
  return { dog, advance }
}

test('both directions of overshoot brake on planted paws and turn back without a pause or snap', (t) => {
  const rig = model()
  for (const [side, fps] of [[-0.45, 20], [0.45, 60], [-0.45, 120]]) {
    const { dog, advance } = overrun(t, side, fps)
    const { landing } = dog.fetch
    const incoming = dog.yaw
    let frames = 0, braced = false, banked = false
    while (dog.fetch.skid && frames++ < 2 * fps) {
      const { brace, bank } = dog.fetch.skid
      pose(rig, dog)
      if (brace > 0.99) {
        braced = true
        assert.ok(rig.body.position.y < 0.21)
        assert.ok(Math.abs(dog.look) > Math.abs(wrap(dog.yaw - incoming)))
        for (const { foot, front, anchor } of rig.legs) {
          const paw = rig.root.worldToLocal(foot.getWorldPosition(new Vector3()))
          assert.ok(Math.abs(paw.y - 0.018) < 0.001)
          if (front) assert.ok(paw.z > anchor.z + 0.09)
        }
      }
      if (Math.abs(bank) > 0.95) {
        banked = true
        assert.ok(bank * side < 0 && dog.speed < 0.8)
        assert.ok(distance(dog, landing) > 0.75)
      }
      const { x, z, yaw } = dog
      advance()
      assert.ok(distance(dog, { x, z }) * fps > 0.2)
      assert.ok(Math.abs(wrap(dog.yaw - yaw)) * fps < 6.3)
    }
    assert.ok(braced && banked && frames / fps < 1)
    assert.equal(dog.fetch.phase, 'recover')
    assert.ok(Math.abs(wrap(dog.yaw - Math.atan2(landing.x - dog.x, landing.z - dog.z))) < 0.05)
    for (let i = 0; i < 2 * fps && !dog.fetch.grip; i++) advance()
    assert.ok(dog.fetch.grip > 0)
  }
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

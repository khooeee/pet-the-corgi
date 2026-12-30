import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'
import { viewpoint } from '../src/play/camera.ts'

test('skin, fur, and touch geometry have consistent finite coordinates', () => {
  const rig = model()
  let ribbons = 0
  rig.root.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const geo = part.geometry
    for (const key of Object.keys(geo.attributes)) {
      const attr = geo.getAttribute(key)
      assert.ok(attr.array.every(Number.isFinite))
      assert.equal(attr.count, geo.attributes.position.count)
    }
    if (part.material === rig.coat.fur) {
      const fibers = geo.getAttribute('fiber')
      assert.equal(fibers.count % 6, 0)
      assert.equal(geo.index.count, fibers.count * 2)
      assert.equal(fibers.getY(0), 0)
      assert.equal(fibers.getY(2), 0.5)
      assert.equal(fibers.getY(4), 1)
      assert.ok(!part.material.depthWrite && part.material.transparent)
      ribbons += fibers.count / 6
    }
  })
  assert.ok(ribbons > 0)
})

test('the dog faces the viewer within the phone and desktop frame and can be touched', () => {
  const rig = model(),
    ray = new Raycaster()
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1366, 768],
    [320, 670],
  ]) {
    for (const seated of [false, true]) {
      const { camera, resize, update } = viewpoint()
      const dog = new Biscuit(),
        player = new Walk()
      player.seated = seated
      resize(w, h)
      for (let i = 0; i < 150; i++) {
        player.update(1 / 60)
        dog.update(1 / 60, player)
        update(player, 0, 1 / 60)
      }
      pose(rig, dog, player)
      rig.root.updateMatrixWorld()
      for (const [i, ear] of rig.face.ears.entries()) {
        const tip = ear.localToWorld(new Vector3((2 * i - 1) * 0.079, 0.163, -0.01)).project(camera)
        assert.ok(Math.abs(tip.x) < 0.8 && tip.y < 0.89)
      }
      const brow = rig.face.node.localToWorld(new Vector3(0, 0.058, 0.09)).project(camera)
      assert.ok(Math.abs(brow.x) < 0.35 && Math.abs(brow.y) < 0.63)
      ray.setFromCamera(new Vector2(brow.x, brow.y), camera)
      assert.equal(ray.intersectObject(rig.root, true)[0].object.userData.zone, 'head')
    }
  }
})

test('a rolled dog fits a narrow phone and its belly is reachable', () => {
  const rig = model(),
    ray = new Raycaster()
  for (const seated of [true, false]) {
    const { camera, resize, update } = viewpoint()
    const dog = new Biscuit(),
      player = new Walk()
    player.seated = seated
    resize(375, 812)
    dog.call()
    dog.rolling = true
    for (let i = 0; i < 300; i++) {
      player.update(1 / 60)
      dog.update(1 / 60, player)
      update(player, dog.roll, 1 / 60)
    }
    pose(rig, dog, player)
    rig.root.updateMatrixWorld()
    for (const end of [-0.49, 0.49]) {
      const point = rig.body.localToWorld(new Vector3(0, 0, end)).project(camera)
      assert.ok(Math.abs(point.x) < 0.99)
    }
    const belly = rig.body.localToWorld(new Vector3(0, -0.13, 0)).project(camera)
    ray.setFromCamera(new Vector2(belly.x, belly.y), camera)
    const first = ray.intersectObject(rig.root, true)[0]
    assert.equal(first.object.userData.zone, 'back')
    assert.ok(rig.body.worldToLocal(first.point).y < -0.09)
  }
})

test('Biscuit accepts strokes on the soft cheek outline', () => {
  const rig = model()
  rig.root.updateMatrixWorld()
  for (const side of [-1, 1]) {
    const origin = rig.face.node.localToWorld(new Vector3(0.115 * side, -0.02, 0.28))
    const ray = new Raycaster(origin, new Vector3(0, 0, -1))
    assert.equal(ray.intersectObject(rig.face.node)[0]?.object.userData.zone, 'head')
  }
})

test('the jaw relaxes after a run and closes at rest', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  const opening = (frames: number) => {
    for (let i = 0; i < frames; i++) dog.update(1 / 60, player)
    pose(rig, dog, player)
    return rig.face.jaw.rotation.x
  }
  const trot = opening(23)
  const idle = opening(160)
  const sleep = opening(660)
  assert.ok(trot > idle && trot < 0.16)
  assert.ok(idle < 0.04)
  assert.ok(sleep < 0.001)
})

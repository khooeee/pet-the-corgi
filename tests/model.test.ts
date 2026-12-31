import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, Quaternion, Raycaster, Vector2, Vector3 } from 'three'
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
      assert.ok(fibers.getZ(0) > 0)
      assert.equal(fibers.getZ(0), fibers.getZ(5))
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
    for (const command of ['stand', 'sit'] as const) {
      const { camera, resize, update } = viewpoint()
      const dog = new Biscuit(),
        player = new Walk()
      dog.call(command)
      resize(w, h)
      for (let i = 0; i < 270; i++) {
        player.update(1 / 60)
        dog.update(1 / 60, player)
        update(player, dog)
      }
      if (command === 'sit') assert.equal(dog.sit, 1)
      pose(rig, dog)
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

test('a rolled dog fits a phone and desktop frame and its belly is reachable', () => {
  const rig = model(),
    ray = new Raycaster()
  for (const [w, h] of [
    [375, 812],
    [1366, 768],
  ]) {
    const { camera, resize, update } = viewpoint()
    const dog = new Biscuit(),
      player = new Walk()
    resize(w, h)
    dog.call('roll')
    for (let i = 0; i < 300; i++) {
      player.update(1 / 60)
      dog.update(1 / 60, player)
      update(player, dog)
    }
    pose(rig, dog)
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

test('legs, paws and the name tag have their own touch targets, even near the belly', () => {
  const rig = model(), dog = new Biscuit(), player = new Walk(), view = viewpoint()
  view.resize(390, 844)
  const ray = new Raycaster()
  function pick(point: Vector3) {
    point.project(view.camera)
    ray.setFromCamera(new Vector2(point.x, point.y), view.camera)
    return ray.intersectObject(rig.root)[0]?.object.userData.zone
  }
  for (const command of ['stand', 'roll'] as const) {
    dog.call(command)
    for (let i = 0; i < 240; i++) dog.update(1 / 60, player)
    pose(rig, dog)
    rig.root.updateMatrixWorld()
    view.update(player, dog)
    if (command === 'stand') assert.equal(pick(rig.tag.localToWorld(new Vector3(0, -0.031, 0.016))), 'tag')
    for (const { hip, shin, foot } of rig.legs) {
      const upper = command === 'roll'
      const leg = (upper ? hip : shin).localToWorld(new Vector3(0, upper ? -0.109 : -0.071, 0))
      assert.equal(pick(leg), 'leg')
      assert.equal(pick(foot.localToWorld(new Vector3(0, 0, 0.044))), 'paw')
      assert.equal(pick(foot.localToWorld(new Vector3(0, -0.013, 0.009))), 'paw')
    }
  }
})

test('only the nose leather and mouth interior are sensitive, not the surrounding fur', () => {
  const rig = model(), dog = new Biscuit(), player = new Walk(), view = viewpoint()
  view.resize(390, 844)
  function pick(x: number, y: number, z: number) {
    const point = rig.face.node.localToWorld(new Vector3(x, y, z)).project(view.camera)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(point.x, point.y), view.camera)
    return ray.intersectObject(rig.root)[0].object.userData.zone
  }
  for (const command of ['stand', 'sit', 'sploot', 'roll'] as const) {
    dog.call(command)
    for (let i = 0; i < 270; i++) dog.update(1 / 60, player)
    pose(rig, dog)
    rig.root.updateMatrixWorld()
    view.update(player, dog)
    for (const side of [-1, 1]) assert.equal(pick(side * 0.054, 0.032, 0.102), 'eye')
    assert.equal(pick(0, -0.031, 0.222), 'nose')
    assert.equal(pick(0, -0.085, 0.193), 'mouth')
    for (const s of [-1, 1]) {
      assert.equal(pick(s * 0.016, -0.034, 0.221), 'nose')
      assert.equal(pick(s * 0.025, -0.055, 0.2), 'head')
      assert.equal(pick(s * 0.012, -0.063, 0.2), 'head')
    }
    assert.equal(pick(0, -0.103, 0.193), 'head')
    assert.equal(pick(0, 0.058, 0.09), 'head')
    if (command !== 'roll') assert.equal(pick(0.09, 0, 0.066), 'head')
  }
})

test('sitting lowers the haunches with both front paws planted and the head upright', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  for (let i = 0; i < 240; i++) dog.update(1 / 60, player)
  pose(rig, dog)
  const feet = rig.legs.filter((leg) => leg.front).map((leg) => leg.foot)
  const planted = feet.map((foot) => foot.getWorldPosition(new Vector3()))
  const rump = () => rig.body.localToWorld(new Vector3(0, -0.12, -0.32)).y
  const standing = rump()
  dog.call('sit')
  for (let i = 0; i < 90; i++) {
    dog.update(1 / 60, player)
    pose(rig, dog)
    for (const [j, foot] of feet.entries()) {
      assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(planted[j]) < 0.01)
    }
  }
  assert.ok(standing - rump() > 0.11 && Math.abs(rump()) < 0.02)
  assert.ok(rig.face.node.getWorldPosition(new Vector3()).y > 0.52)
  assert.ok(new Vector3(0, 1, 0).transformDirection(rig.face.node.matrixWorld).y > 0.95)
})

test('a sploot keeps the paws near the grass and both back feet stretched out in view', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  for (let i = 0; i < 240; i++) dog.update(1 / 60, player)
  dog.call('sploot')
  for (let i = 0; i < 60; i++) {
    dog.update(1 / 60, player)
    pose(rig, dog)
    rig.root.updateMatrixWorld()
    for (const { foot } of rig.legs) {
      const bottom = new Box3().setFromObject(foot, true).min.y
      assert.ok(Math.abs(bottom) < 0.012)
    }
  }
  assert.ok(rig.body.position.y < 0.16)
  assert.ok(rig.face.eyes.every((eye) => eye.open.visible))
  const view = viewpoint()
  for (const [w, h] of [
    [375, 812],
    [844, 390],
    [1366, 768],
  ]) {
    view.resize(w, h)
    view.update(player, dog)
    for (const { foot, front } of rig.legs) {
      const toes = foot.localToWorld(new Vector3(0, 0, 0.08))
      const local = rig.body.worldToLocal(toes.clone())
      assert.ok(front ? local.z > 0.4 : local.z < -0.5)
      const tip = toes.project(view.camera)
      assert.ok(Math.abs(tip.x) < 0.93 && Math.abs(tip.y) < 0.63)
    }
  }
})

test('the head rolls with the shoulders and rests just above the grass', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  const neutral = new Quaternion()
  for (let i = 0; i < 240; i++) dog.update(1 / 60, player)
  for (const command of ['roll', 'stand'] as const) {
    dog.call(command)
    for (let i = 0; i < 90; i++) {
      dog.update(1 / 60, player)
      pose(rig, dog)
      const { node, ears } = rig.face
      assert.ok(node.quaternion.angleTo(neutral) < 1.15)
      const height = node.getWorldPosition(new Vector3()).y
      assert.ok(height > 0.12)
      for (const [index, ear] of ears.entries()) {
        const tip = ear.localToWorld(new Vector3((2 * index - 1) * 0.079, 0.163, -0.01))
        assert.ok(tip.y > 0)
      }
      if (dog.roll === 1) {
        assert.ok(height < 0.17)
        assert.ok(new Vector3(0, 1, 0).transformDirection(node.matrixWorld).y < -0.6)
      }
    }
    assert.equal(dog.roll, command === 'roll' ? 1 : 0)
  }
})

test('the jaw relaxes after a run and closes at rest', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  const opening = (frames: number) => {
    for (let i = 0; i < frames; i++) dog.update(1 / 60, player)
    pose(rig, dog)
    return rig.face.jaw.rotation.x
  }
  const trot = opening(23)
  const idle = opening(215)
  const sleep = opening(660)
  assert.ok(trot > idle && trot < 0.16)
  assert.ok(idle < 0.04)
  assert.ok(sleep < 0.001)
})

test('a scratch brings out a rounded tongue briefly and rolling tucks it away', () => {
  const rig = model(),
    dog = new Biscuit(),
    player = new Walk()
  const { tongue, jaw } = rig.face
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) dog.update(1 / 60, player)
    pose(rig, dog)
  }
  dog.call('sit')
  for (let i = 0; i < 270 && !dog.settled; i++) advance(1)
  assert.ok(dog.settled)
  assert.ok(!tongue.visible)
  dog.stroke('ear', 0.6)
  advance(6)
  const start = jaw.rotation.x
  assert.ok(!tongue.visible && start < 0.05)
  advance(14)
  assert.ok(!tongue.visible && jaw.rotation.x > start + 0.02)
  advance(20)
  assert.ok(tongue.visible && jaw.rotation.x > 0.22)
  const tip = tongue.getVertexPosition(tongue.geometry.attributes.position.count - 1, new Vector3())
  assert.ok(tip.y < -0.14 && tip.z > 0.2)
  dog.call('roll')
  advance(30)
  assert.ok(!tongue.visible && jaw.rotation.x < 0.08)
  advance(160)
  dog.stroke('belly', 1)
  advance(30)
  assert.ok(!tongue.visible)
})

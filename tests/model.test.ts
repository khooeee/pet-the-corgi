import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector2, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Pack } from '../src/play/pack.ts'
import { Walk } from '../src/play/walk.ts'
import { viewpoint } from '../src/play/camera.ts'

test('coats share finite surfaces and have their own petting uniforms', () => {
  const a = model(0),
    b = model(1)
  assert.notEqual(a.coat.uniforms.touch, b.coat.uniforms.touch)
  assert.equal((a.body.children[0] as Mesh).geometry, (b.body.children[0] as Mesh).geometry)
  a.root.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const geo = part.geometry
    for (const key of Object.keys(geo.attributes)) {
      const attr = geo.getAttribute(key)
      assert.ok(attr.array.every(Number.isFinite))
      assert.equal(attr.count, geo.attributes.position.count)
    }
  })
})

test('the dog faces the viewer within the phone and desktop frame and can be touched', () => {
  const rig = model(0),
    ray = new Raycaster()
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1366, 768],
    [320, 670],
  ]) {
    for (const seated of [false, true]) {
      const { camera, resize, update } = viewpoint()
      const pack = new Pack(),
        player = new Walk()
      player.seated = seated
      resize(w, h)
      for (let i = 0; i < 150; i++) {
        player.update(1 / 60)
        pack.update(1 / 60, player)
        update(player, 0, 1 / 60)
      }
      pose(rig, pack.friend, pack.time, player)
      rig.root.updateMatrixWorld()
      for (const side of [-1, 1]) {
        const tip = rig.face.node.localToWorld(new Vector3(side * 0.145, 0.209, -0.04)).project(camera)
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
  const rig = model(2),
    ray = new Raycaster()
  for (const seated of [true, false]) {
    const { camera, resize, update } = viewpoint()
    const pack = new Pack(),
      player = new Walk()
    player.seated = seated
    resize(375, 812)
    pack.call(pack.dogs[2])
    pack.friend.rolling = true
    for (let i = 0; i < 300; i++) {
      player.update(1 / 60)
      pack.update(1 / 60, player)
      update(player, pack.friend.roll, 1 / 60)
    }
    pose(rig, pack.friend, pack.time, player)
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

test('Biscuit has a fuller coat and accepts strokes along the fluffy cheek edges', () => {
  const biscuit = model(0),
    pepper = model(1)
  const cheek = (rig: ReturnType<typeof model>, side: number) => {
    rig.root.updateMatrixWorld()
    const origin = rig.face.node.localToWorld(new Vector3(0.154 * side, -0.02, 0.28))
    const ray = new Raycaster(origin, new Vector3(0, 0, -1))
    return ray.intersectObject(rig.face.node)[0]?.object.userData.zone
  }
  for (const side of [-1, 1]) {
    assert.equal(cheek(biscuit, side), 'head')
    assert.equal(cheek(pepper, side), undefined)
  }
})

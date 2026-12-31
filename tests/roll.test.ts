import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Mesh, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { viewpoint } from '../src/play/camera.ts'
import { Walk } from '../src/play/walk.ts'

function setup(yaw = 0) {
  const player = new Walk()
  player.yaw = yaw
  const dog = new Biscuit()
  const rig = model()
  function frame() {
    dog.update(1 / 60, player)
    pose(rig, dog)
    rig.root.updateMatrixWorld()
  }
  for (let i = 0; i < 480; i++) frame()
  const start = rig.root.matrixWorld.clone().invert()
  const offset = () => rig.root.position.clone().applyMatrix4(start)
  return { dog, rig, player, frame, offset }
}

test('Biscuit crouches, rolls across the grass and gets up without spinning or floating', () => {
  const { dog, rig, frame, offset } = setup()
  const facing = rig.root.rotation.y
  const skin = new Box3()
  for (const command of ['roll', 'stand'] as const) {
    dog.call(command)
    for (let i = 0; i < 75; i++) {
      frame()
      const angle = rig.body.rotation.z
      const { x, z } = offset()
      assert.ok(Math.abs(rig.root.rotation.y - facing) < 0.01)
      assert.ok(Math.abs(z) < 0.005)
      if (angle > 0.3) {
        assert.ok(rig.body.position.y < 0.18)
        assert.ok(-x > 0.12 * angle && -x < 0.19 * angle)
      }
      // Check actual skin contact, ignoring the soft fur and invisible touch targets.
      skin.makeEmpty()
      rig.root.traverseVisible((part) => {
        if (part instanceof Mesh && part.material === rig.coat.skin) skin.expandByObject(part, true)
      })
      assert.ok(Math.abs(skin.min.y) < 0.018, `ground clearance ${skin.min.y}`)
    }
    assert.ok(dog.settled)
    if (command === 'roll') assert.ok(offset().x < -0.3)
    else assert.ok(offset().length() < 0.001)
  }
})

test('the camera shows the sideways motion from nose to tail on phones and desktops', () => {
  for (const [width, height, yaw] of [
    [375, 812, -1.45],
    [375, 812, 1.5],
    [1366, 768, 0],
  ]) {
    const { dog, rig, player, frame } = setup(yaw)
    const view = viewpoint()
    view.resize(width, height)
    view.update(player, dog)
    const center = () => rig.body.getWorldPosition(new Vector3()).project(view.camera).x
    const start = center()
    dog.call('roll')
    for (let i = 0; i < 75; i++) {
      frame()
      view.update(player, dog)
      const nose = rig.face.node.localToWorld(new Vector3(0, -0.04, 0.22))
      const tail = rig.tail.localToWorld(new Vector3(0, 0.03, -0.11))
      assert.ok(Math.abs(nose.project(view.camera).x) < 1)
      assert.ok(Math.abs(tail.project(view.camera).x) < 1)
    }
    assert.ok(start - center() > 0.15)
  }
})

test('an interrupted roll retraces the same path before sitting', () => {
  const { dog, frame, offset } = setup()
  dog.call('roll')
  for (let i = 0; i < 42; i++) frame()
  let previous = offset()
  assert.ok(previous.x < -0.15)
  dog.call('sit')
  for (let i = 0; i < 100; i++) {
    frame()
    const current = offset()
    assert.ok(current.x >= previous.x && current.distanceTo(previous) < 0.015)
    if (dog.sit) assert.ok(current.length() < 0.001)
    previous = current
  }
  assert.equal(dog.sit, 1)
})

test('Biscuit stays on the grass between a sit and a roll, including a change of cue', () => {
  const { dog, rig, frame } = setup()
  dog.call('sit')
  for (let i = 0; i < 60; i++) frame()
  const skin = new Box3()
  for (const [action, frames] of [['roll', 90], ['sit', 100], ['roll', 145], ['sit', 145]] as const) {
    dog.call(action)
    for (let i = 0; i < frames; i++) {
      const previous = rig.root.position.clone()
      frame()
      assert.equal(dog.sit + dog.sploot + dog.roll, 1)
      assert.ok(previous.distanceTo(rig.root.position) < 0.02)
      skin.makeEmpty()
      rig.root.traverseVisible((part) => {
        if (part instanceof Mesh && part.material === rig.coat.skin) skin.expandByObject(part, true)
      })
      assert.ok(Math.abs(skin.min.y) < 0.02, `ground clearance ${skin.min.y}`)
    }
    if (frames === 90) assert.ok(dog.roll > 0 && dog.roll < 1)
    else assert.ok(dog.settled && dog[action] === 1)
  }
})

test('the turn between a sploot and belly rub stays low and can reverse mid-turn', () => {
  const { dog, rig, frame } = setup()
  dog.call('sploot')
  for (let i = 0; i < 70; i++) frame()
  const bounds = new Box3()
  for (const [action, frames] of [['roll', 42], ['sploot', 60], ['roll', 80], ['sploot', 80]] as const) {
    dog.call(action)
    for (let i = 0; i < frames; i++) {
      const previous = rig.root.position.clone()
      frame()
      assert.equal(dog.sploot + dog.roll, 1)
      assert.ok(rig.body.position.y < 0.18 && previous.distanceTo(rig.root.position) < 0.02)
      bounds.makeEmpty()
      rig.root.traverseVisible((part) => {
        if (part instanceof Mesh && part.material === rig.coat.skin) bounds.expandByObject(part, true)
      })
      assert.ok(Math.abs(bounds.min.y) < 0.02, `ground clearance ${bounds.min.y}`)
    }
    if (frames === 42) assert.ok(!dog.settled && dog.roll > 0 && dog.roll < 1)
    else assert.ok(dog.settled && dog[action] === 1)
  }
})

test('Biscuit slides between sitting and splooting without standing, even on a quick reversal', () => {
  const { dog, rig, frame } = setup()
  dog.call('sit')
  for (let i = 0; i < 60; i++) frame()
  const paws = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
  const bounds = new Box3()
  for (const [action, frames] of [['sploot', 70], ['sit', 32], ['sploot', 40], ['sit', 70]] as const) {
    dog.call(action)
    for (let i = 0; i < frames; i++) {
      frame()
      assert.equal(dog.sit + dog.sploot, 1)
      assert.equal(dog.roll, 0)
      for (const [index, { hip, foot, front }] of rig.legs.entries()) {
        if (!front) assert.ok(hip.getWorldPosition(new Vector3()).y < 0.2)
        assert.ok(Math.abs(bounds.setFromObject(foot, true).min.y) < 0.02)
        const current = foot.getWorldPosition(new Vector3())
        assert.ok(current.distanceTo(paws[index]) < 0.02)
        paws[index].copy(current)
      }
    }
    if (frames === 32) assert.ok(!dog.settled && dog.sit > 0 && dog.sploot > 0)
    else assert.ok(dog.settled && dog[action] === 1)
  }
})

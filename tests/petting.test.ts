import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

function visit(fps = 60) {
  const dog = new Biscuit()
  const player = new Walk()
  const rig = model()
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds * fps); i++) dog.update(1 / fps, player)
    pose(rig, dog)
  }
  advance(4)
  return { dog, rig, advance }
}

test('Biscuit stays alert while being stroked standing or sitting', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, rig, advance } = visit(fps)
    const initial = rig.face.node.quaternion.clone()
    dog.stroke('head', 0.22)
    advance(0.1)
    assert.ok(rig.face.node.quaternion.angleTo(initial) < 0.04)
    advance(0.7)
    assert.ok(rig.face.node.quaternion.angleTo(initial) > 0.1)
    for (let i = 0; i < 20; i++) {
      dog.stroke(i % 2 ? 'head' : 'back', 0.22, 1, 'drag')
      advance(0.3)
      assert.ok(rig.face.eyes.every((eye) => eye.open.visible && eye.open.scale.y > 0.9))
    }
    dog.call('sit')
    advance(1)
    for (let i = 0; i < 24; i++) {
      dog.stroke('head', 0.22, 1, 'drag')
      advance(0.3)
      assert.equal(dog.pet.eyesClosed, 0)
      assert.ok(rig.face.eyes.every((eye) => eye.open.visible && eye.open.scale.y > 0.9))
    }
  }
})

test('tapping repeatedly or holding still does not close his eyes while lying down', () => {
  for (const command of ['sploot', 'roll'] as const) {
    const { dog, rig, advance } = visit()
    dog.call(command)
    advance(1.3)
    for (let i = 0; i < 30; i++) {
      dog.stroke('head', 0.22)
      advance(0.25)
      assert.equal(dog.pet.eyesClosed, 0)
    }
    dog.pet.held = true
    advance(8)
    assert.ok(dog.pet.relaxed === 1 && rig.face.eyes.every((eye) => eye.open.visible))
  }
})

test('sustained dragging closes his eyes over four seconds regardless of pointer frequency', () => {
  for (const [fps, command] of [[20, 'sploot'], [60, 'roll'], [120, 'sploot']] as const) {
    const { dog, rig, advance } = visit(fps)
    dog.call(command)
    advance(1.3)
    assert.ok(dog.settled)
    dog.stroke('head', 0.22)
    dog.pet.held = true
    for (let i = 0; i < 3 * fps; i++) {
      dog.stroke(command === 'roll' ? 'belly' : 'back', 0.91 / fps, 1, 'drag')
      advance(1 / fps)
      if (i < 2.9 * fps) assert.equal(dog.pet.eyesClosed, 0)
    }
    dog.pet.held = false
    advance(0.1)
    assert.ok(dog.pet.eyesClosed > 0 && dog.pet.eyesClosed < 0.02)
    advance(1.9)
    assert.ok(rig.face.eyes.every((eye) => eye.open.scale.y > 0.4 && eye.open.scale.y < 0.65))
    advance(2.1)
    assert.ok(rig.face.eyes.every((eye) => eye.closed.visible))
    advance(2.5)
    assert.equal(dog.pet.eyesClosed, 0)
  }
})

test('short strokes add up, but long pauses and new tricks reset the rub', () => {
  const { dog, advance } = visit()
  function rub() {
    dog.stroke('ear', 0.22)
    for (let i = 0; i < 10; i++) dog.stroke('ear', 0.15, 1, 'drag')
    advance(0.5)
  }
  dog.call('sploot')
  rub() // Still lowering himself.
  advance(0.6)
  rub()
  assert.equal(dog.pet.eyesClosed, 0)
  for (let i = 0; i < 6; i++) {
    dog.stroke('head', 0.22)
    dog.stroke('ear', 0, 1, 'drag')
    advance(0.5)
  }
  rub()
  assert.equal(dog.pet.eyesClosed, 0)
  dog.call('roll')
  advance(2)
  rub()
  assert.equal(dog.pet.eyesClosed, 0)
  rub()
  advance(4.2)
  assert.equal(dog.pet.eyesClosed, 1)
  dog.call()
  advance(1)
  assert.equal(dog.pet.eyesClosed, 0)
})

test('repeated strokes blend into a sustained scratch on either ear', () => {
  const { dog, rig, advance } = visit()
  for (let i = 0; i < 10; i++) {
    dog.stroke('ear', 0.04, 1)
    advance(0.1)
  }
  assert.ok(rig.face.node.rotation.z > 0.15)
  const previous = rig.face.node.quaternion.clone()
  dog.stroke('ear', 0.22, -1)
  advance(1 / 60)
  assert.ok(previous.angleTo(rig.face.node.quaternion) < 0.05)
  assert.ok(rig.face.eyes.every((eye) => eye.open.visible))
  advance(0.8)
  assert.ok(rig.face.node.rotation.z < -0.15)
})

test('a back scratch becomes a gentle lean with all paws planted', () => {
  const { dog, rig, advance } = visit()
  const facing = rig.root.rotation.y
  const feet = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
  for (const zone of ['back', 'rump'] as const) {
    dog.stroke(zone, 0.22)
    for (let i = 0; i < 60; i++) {
      const angle = rig.body.rotation.z
      advance(1 / 60)
      assert.ok(Math.abs(rig.body.rotation.z - angle) < 0.005)
      assert.ok(Math.abs(rig.root.rotation.y - facing) < 0.01)
      for (const [j, { foot }] of rig.legs.entries()) {
        assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(feet[j]) < 0.012)
      }
    }
    assert.ok(rig.body.position.x > 0.002)
  }
})

test('one rump scratch swings the hips side to side, then settles without sliding the paws', () => {
  for (const command of ['stand', 'sit', 'sploot', 'roll'] as const) {
    const { dog, rig, advance } = visit()
    dog.call(command)
    advance(1.5)
    const rear = () => rig.root.worldToLocal(rig.tail.getWorldPosition(new Vector3())).x
    const center = rear()
    const feet = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
    dog.stroke('rump', 0.22)
    let left = 0, right = 0
    for (let i = 0; i < 120; i++) {
      advance(1 / 60)
      const x = rear() - center
      left = Math.min(left, x)
      right = Math.max(right, x)
      if (command === 'stand') {
        for (const [j, { foot }] of rig.legs.entries()) {
          assert.ok(foot.getWorldPosition(new Vector3()).distanceTo(feet[j]) < 0.012)
        }
      }
    }
    const reach = command === 'stand' ? 0.05 : 0.022
    assert.ok(left < -reach && right > reach)
    advance(1.5)
    assert.ok(Math.abs(rear() - center) < 0.002)
  }
})

test('holding a pat keeps Biscuit content until released or given another cue', () => {
  const { dog, advance } = visit()
  dog.stroke('head', 0.22)
  dog.pet.held = true
  advance(18)
  assert.equal(dog.pet.relaxed, 1)
  assert.equal(dog.rest, 0)
  dog.pet.held = false
  advance(2.5)
  assert.equal(dog.pet.relaxed, 0)
  dog.stroke('ear', 0.22)
  dog.pet.held = true
  advance(1)
  dog.call('sit')
  advance(0.9)
  assert.ok(!dog.pet.active && !dog.pet.held)
  assert.equal(dog.sit, 1)
})

test('only the touched eye closes, then reopens without a growl', () => {
  const { dog, rig, advance } = visit()
  for (const side of [-1, 1]) {
    dog.stroke('head', 0.22)
    dog.pet.held = true
    dog.pet.blink(side * 0.054)
    advance(0.13)
    for (const { open, closed, s } of rig.face.eyes) {
      assert.equal(closed.visible, s === side)
      assert.equal(open.visible, s !== side)
    }
    assert.ok(!dog.pet.held && !dog.pet.growl && !rig.face.teeth.visible && !dog.pet.flinch)
    advance(0.4)
    assert.ok(rig.face.eyes.every(({ open }) => open.visible) && !dog.pet.growl)
  }
})

test('a tap swings the tag gently from its loop without starting a scratch', () => {
  for (const fps of [20, 60, 120]) {
    const { dog, rig, advance } = visit(fps)
    advance(1) // Finish turning to the player before measuring the swing.
    const { tag } = rig
    const pivot = tag.position.clone(), rest = tag.rotation.z
    dog.pet.tapTag(-0.01)
    advance(0.1)
    const first = tag.rotation.z - rest
    assert.ok(first > 0.18 && first < 0.3 && tag.position.equals(pivot))
    advance(0.17)
    assert.ok(tag.rotation.z < rest && rest - tag.rotation.z < first)
    advance(1.4)
    assert.ok(Math.abs(tag.rotation.z - rest) < 0.001 && !dog.pet.active)
    dog.pet.tapTag(0.01)
    advance(0.1)
    assert.ok(tag.rotation.z < rest - 0.18)
  }
})

test('a nose or mouth tap interrupts a scratch with a brief growl, then the face relaxes', () => {
  const { dog, rig, advance } = visit()
  dog.call('sploot')
  advance(1)
  for (let i = 0; i < 12; i++) dog.stroke('back', 0.22, 1, 'drag')
  dog.pet.held = true
  advance(0.6)
  const tilt = rig.face.node.quaternion.clone()
  dog.growl()
  advance(0.13)
  assert.ok(!dog.pet.active && !dog.pet.held && !dog.pet.squint)
  assert.ok(tilt.angleTo(rig.face.node.quaternion) < 0.04)
  advance(0.35)
  assert.ok(!rig.face.tongue.visible && !dog.pet.eyesClosed)
  assert.ok(dog.pet.growl > 0.95 && rig.face.teeth.visible)
  assert.ok(rig.face.eyes.every(({ open }) => open.visible && open.scale.y < 0.7))
  dog.stroke('ear', 0.22, 1, 'drag')
  advance(1.2)
  assert.ok(!dog.pet.growl && !rig.face.teeth.visible)
  assert.ok(dog.pet.flinch < 0.01 && dog.pet.relaxed > 0.7 && !dog.pet.eyesClosed)
})

test('growling keeps the current head pose, including during a nap', () => {
  for (const command of ['stand', 'sit', 'sploot', 'roll', 'nap'] as const) {
    const { dog, rig, advance } = visit()
    if (command === 'nap') {
      advance(13.7)
      assert.ok(dog.resting && dog.sploot === 1)
    } else {
      dog.call(command)
      advance(1.5)
    }
    const head = rig.face.node
    const start = head.getWorldPosition(new Vector3())
    const facing = head.getWorldDirection(new Vector3())
    dog.growl()
    for (let i = 0; i < 33; i++) {
      advance(1 / 60)
      // Allow breathing and idle motion, but no recoil, dip or turn away.
      assert.ok(head.getWorldPosition(new Vector3()).distanceTo(start) < 0.006)
      assert.ok(head.getWorldDirection(new Vector3()).angleTo(facing) < 0.05)
    }
    assert.ok(rig.face.teeth.visible && rig.face.eyes.every(({ open }) => open.visible))
  }
})

test('a growl does not start or interrupt a sniff as the smile fades', (t) => {
  t.mock.method(Math, 'random', () => 0)
  for (const time of [6.4, 7.1]) {
    const { dog, rig, advance } = visit()
    advance(time - dog.time)
    const head = rig.face.node
    const start = head.position.y
    assert.ok(time < 7 ? dog.smile > 0.95 : dog.sniff > 0.9)
    dog.growl()
    advance(0.5)
    assert.ok(Math.abs(head.position.y - start) < 0.005)
  }
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Mesh, Vector3 } from 'three'
import { pose } from '../src/dog/animate.ts'
import { model } from '../src/dog/model.ts'
import { Biscuit } from '../src/play/biscuit.ts'
import { Walk } from '../src/play/walk.ts'

test('both rear heels stand directly under the rump', () => {
  const rig = model()
  pose(rig, new Biscuit())
  rig.root.updateMatrixWorld()
  const torso = rig.body.children.find((part) => part instanceof Mesh && part.material === rig.coat.skin)
  assert.ok(torso)
  const rear = new Box3().setFromObject(torso, true).min.z
  for (const { foot, front } of rig.legs) {
    if (front) continue
    const heel = new Box3().setFromObject(foot, true).min
    assert.ok(Math.abs(heel.z - rear) < 0.025)
    assert.ok(Math.abs(heel.y) < 0.005)
  }
})

test('a walking stride lifts all four paws separately and the planted feet stay still', () => {
  const rig = model(), dog = new Biscuit(), player = new Walk()
  dog.x = 0.15
  const previous = rig.legs.map(() => new Vector3())
  const lifted = new Set<number>()
  let planted = 0
  for (let i = 0; i < 90; i++) {
    dog.update(1 / 60, player)
    pose(rig, dog)
    const paws = rig.legs.map(({ foot }) => foot.getWorldPosition(new Vector3()))
    if (i > 50) {
      assert.ok(paws.filter((p) => p.y < 0.02).length >= 2)
      for (const [j, p] of paws.entries()) {
        if (p.y > 0.047) {
          lifted.add(j)
          const { hip, anchor } = rig.legs[j]
          assert.ok(Math.abs(hip.position.y - anchor.y) < 0.012)
        }
        if (p.y <= 0.01801 && previous[j].y <= 0.01801) {
          assert.ok(p.distanceTo(previous[j]) < 0.001)
          planted++
        }
      }
    }
    paws.forEach((p, j) => previous[j].copy(p))
  }
  assert.equal(lifted.size, 4)
  assert.ok(planted >= 60)
})

test('each back paw trails at peak lift and the upper leg stays under the rump', () => {
  const rig = model(), dog = new Biscuit()
  const local = (part: typeof rig.body) => rig.body.worldToLocal(part.getWorldPosition(new Vector3()))
  for (const { front, anchor, foot, shin } of rig.legs) {
    if (front) continue
    dog.speed = 0
    pose(rig, dog)
    const standing = local(foot).z
    dog.speed = dog.walkSpeed
    let peak = 0, trail = 0
    for (let i = 0; i < 100; i++) {
      dog.step = i / 100
      pose(rig, dog)
      assert.ok(local(shin).z - anchor.z < 0.09)
      const height = foot.getWorldPosition(new Vector3()).y
      if (height > peak) {
        peak = height
        trail = standing - local(foot).z
      }
    }
    assert.ok(peak > 0.047 && trail > 0.015 && trail < 0.04)
  }
})

test('a sprint has airborne strides without pulling the hips above the rump', () => {
  const rig = model(), dog = new Biscuit()
  dog.trot = dog.sprint = 1
  dog.speed = 2.65
  let airborne = 0
  const planted = new Set<number>()
  const previous = rig.legs.map(() => new Vector3())
  for (let i = 0; i <= 100; i++) {
    dog.step = i / 100
    dog.z = dog.stride * dog.step
    pose(rig, dog)
    let contacts = 0
    for (const [j, { foot, hip, anchor, front }] of rig.legs.entries()) {
      const point = foot.getWorldPosition(new Vector3())
      if (!front) assert.ok(Math.abs(hip.position.y - anchor.y) < 0.033)
      if (point.y < 0.01801) {
        contacts++
        if (i && previous[j].y < 0.01801) {
          assert.ok(point.distanceTo(previous[j]) < 0.001)
          planted.add(j)
        }
      }
      previous[j].copy(point)
    }
    if (!contacts) airborne++
  }
  assert.ok(airborne > 10 && airborne < 40)
  assert.equal(planted.size, 4)
})

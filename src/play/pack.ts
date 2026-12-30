import { clamp, damp, random, wrap } from '../math.ts'
import type { Zone } from '../dog/pelt.ts'

export const names = ['Biscuit', 'Pepper', 'Honey', 'Maple']
type Point = { x: number; z: number }
export type Walker = Point & { yaw: number; seated: boolean }

function puppy(id: number, x: number, z: number) {
  return {
    id,
    x,
    z,
    yaw: 0,
    speed: 0,
    step: 0,
    goal: { x, z },
    wait: id === 0 ? 12 : 5 + id * 2,
    rest: 0,
    resting: false,
    arriving: id === 0,
    roll: 0,
    rolling: false,
    side: 0,
    zone: 'head' as Zone,
    joy: 0,
    pet: 0,
    look: 0,
    tilt: 0,
  }
}
export type Puppy = ReturnType<typeof puppy>
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export class Pack {
  dogs = [puppy(0, -0.07, -3.1), puppy(1, -1.98, -4.36), puppy(2, 2.1, -3.73), puppy(3, 1.4, 3.2)]
  friend = this.dogs[0]
  rand = random(816)
  time = 0
  seatedTime = 0

  call(dog = this.friend) {
    if (this.friend !== dog) {
      const last = this.friend
      last.wait = 0
      last.arriving = last.rolling = false
      last.pet = 0
      this.friend = dog
    }
    dog.rolling = dog.resting = false
    dog.wait = 12
    dog.side = 0
    dog.arriving = true
  }

  stroke(dog: Puppy, zone: Zone, amount: number) {
    if (this.friend !== dog) {
      this.call(dog)
      dog.arriving = false
    }
    dog.zone = zone
    dog.wait = 15
    dog.pet = 0.43
    dog.resting = false
    dog.joy = clamp(dog.joy + amount)
    dog.tilt = zone === 'ear' ? 0.22 : 0.08
    if (zone === 'back' || zone === 'rump') dog.side = 3
  }

  update(dt: number, player: Walker) {
    this.time += dt
    this.seatedTime = player.seated ? this.seatedTime + dt : 0
    for (const dog of this.dogs) {
      dog.wait -= dt
      dog.side -= dt
      dog.pet = Math.max(0, dog.pet - dt)
      dog.joy = Math.max(0, dog.joy - dt * 0.17)
      dog.tilt = damp(dog.tilt, 0, 3, dt)
      const near = distance(dog, player)
      if (dog === this.friend) {
        if (!dog.arriving && (near > 2.1 || near < 0.86)) this.call()
        if (dog.wait <= 0 && !dog.rolling && !dog.arriving) {
          dog.resting = !dog.resting
          dog.wait = dog.resting ? 6 : 18
        }
        if (dog.arriving) {
          const d = player.seated ? 1.025 : 1.29
          const side = player.seated ? 0.105 : 0.15
          dog.goal = {
            x: player.x + Math.sin(player.yaw) * d + Math.cos(player.yaw) * side,
            z: player.z - Math.cos(player.yaw) * d + Math.sin(player.yaw) * side,
          }
          if (distance(dog, dog.goal) < 0.052) dog.arriving = false
        } else dog.goal = { x: dog.x, z: dog.z }
      } else if (this.seatedTime > 1.6 && dog.id === (this.friend.id + 1) % this.dogs.length) {
        // A second corgi comes to keep a seated visitor company.
        const a = player.yaw - 0.58
        dog.goal = { x: player.x + 1.44 * Math.sin(a), z: player.z - 1.44 * Math.cos(a) }
        dog.resting = distance(dog, dog.goal) < 0.08
        dog.wait = 1
      } else if (dog.wait <= 0) {
        this.wander(dog, player)
      }
      dog.roll = damp(dog.roll, dog.rolling && !dog.arriving ? 1 : 0, 4.2, dt)
      dog.rest = damp(dog.rest, dog.resting ? 1 : 0, 4, dt)
      this.move(dog, player, dt)
    }
    this.separate(player)
  }

  private wander(dog: Puppy, player: Walker) {
    const chase = dog.id === 2 && this.rand() < 0.45
    const target = chase ? this.dogs[1] : player
    const a = player.yaw + this.rand() * 3.8 - 1.9
    const d = chase ? 1 : 2.6 + this.rand() * 4
    const x = target.x + Math.sin(a) * d,
      z = target.z - Math.cos(a) * d
    const factor = Math.min(1, 9.3 / Math.hypot(x, z))
    dog.resting = this.rand() < 0.24 && !dog.resting && distance(dog, player) > 2
    dog.goal = dog.resting ? { x: dog.x, z: dog.z } : { x: x * factor, z: z * factor }
    dog.wait = dog.resting ? 6 : 6 + this.rand() * 6
  }

  private move(dog: Puppy, player: Walker, dt: number) {
    const d = distance(dog, dog.goal)
    const active = dog === this.friend
    const angle = Math.atan2(player.x - dog.x, player.z - dog.z)
    const wanted = active
      ? angle - (dog.rolling ? 1.36 : dog.side > 0 ? 1.15 : 0.53)
      : distance(dog, player) < 1.65
        ? angle
        : dog.yaw
    const walk = d > 0.052 && dog.roll < 0.14 && dog.rest < 0.22 && !dog.pet
    let yaw = wanted
    if (walk) {
      yaw = Math.atan2(dog.goal.x - dog.x, dog.goal.z - dog.z)
      // When called from behind, steer around the viewer instead of through them.
      const ahead = wrap(yaw - angle)
      if (active && distance(dog, player) < 1.26 && Math.cos(ahead) > 0.02) {
        const tangent = Math.acos(clamp((distance(dog, player) - 0.76) * 1.3))
        yaw = angle + (ahead < 0 ? -1 : 1) * Math.max(tangent, Math.abs(ahead))
      }
    }
    dog.yaw = wrap(dog.yaw + damp(0, wrap(yaw - dog.yaw), walk ? 10 : 5.5, dt))
    const pace = active ? 2.45 : dog.id === 2 ? 1.74 : 1.1
    const speed = walk ? Math.min(d * 4, pace) * clamp(Math.cos(yaw - dog.yaw)) : 0
    dog.speed = damp(dog.speed, speed, 11, dt)
    if (walk) {
      const step = Math.min(d, dog.speed * dt)
      dog.x += step * Math.sin(dog.yaw)
      dog.z += step * Math.cos(dog.yaw)
      dog.step += step * 13.8
    }
    dog.look = damp(dog.look, walk ? 0 : clamp(wrap(angle - dog.yaw), -0.94, 0.94), 6, dt)
  }

  private separate(player: Walker) {
    for (const dog of this.dogs) {
      if (dog === this.friend) {
        const d = distance(dog, player)
        if (d < 0.73) {
          const a = Math.atan2(dog.x - player.x, dog.z - player.z)
          dog.x = player.x + 0.73 * Math.sin(a)
          dog.z = player.z + 0.73 * Math.cos(a)
        }
        continue
      }
      for (const other of [...this.dogs, player]) {
        if (other === dog) continue
        const d = distance(dog, other)
        const min = other === player ? 1.15 : 0.74
        if (d < min) {
          const angle = Math.atan2(dog.x - other.x, dog.z - other.z)
          dog.x = other.x + Math.sin(angle) * min
          dog.z = other.z + Math.cos(angle) * min
        }
      }
    }
  }
}

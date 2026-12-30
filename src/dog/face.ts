import { Group, type ShaderMaterial } from 'three'
import { profile, surface } from './surface.ts'
import { pelt } from './pelt.ts'
import { arc, oval, detail } from './details.ts'

const muzzle = profile(
  [
    [0.064, 0, -0.02, -0.02],
    [0.09, 0.078, -0.055, 0.024],
    [0.111, 0.063, -0.061, 0.022],
    [0.14, 0.054, -0.065, 0.009],
    [0.171, 0.048, -0.062, 0.002],
    [0.193, 0.036, -0.053, -0.005],
    [0.2, 0, -0.021, -0.021],
  ],
  (p, a) => {
    // Centre crease between the two whisker pads.
    p.y += 0.006 * Math.exp((-p.x * p.x) / 0.000108) * Math.max(0, Math.sin(a))
    if (p.y < -0.04) p.y += 0.008 * Math.exp((-p.x * p.x) / 0.00009)
  },
)

const smile = surface(
  profile([
    [0.062, 0, -0.035, -0.035],
    [0.082, 0.087, -0.055, -0.028],
    [0.104, 0.071, -0.078, -0.038],
    [0.131, 0.053, -0.097, -0.045],
    [0.161, 0.045, -0.103, -0.046],
    [0.179, 0.033, -0.09, -0.049],
    [0.185, 0, -0.063, -0.063],
  ]),
)
const chin = profile([
  [0.049, 0, -0.071, -0.071],
  [0.079, 0.073, -0.092, -0.048],
  [0.113, 0.058, -0.115, -0.073],
  [0.145, 0.045, -0.122, -0.093],
  [0.165, 0.037, -0.116, -0.096],
  [0.18, 0, -0.101, -0.101],
])
const nose = surface(
  profile(
    [
      [0.156, 0, 0, 0],
      [0.18, 0.031, -0.013, 0.015],
      [0.202, 0.034, -0.021, 0.016],
      [0.212, 0.029, -0.023, 0.012],
      [0.217, 0, -0.01, -0.01],
    ],
    (p) => {
      p.x *= 1 + p.y * 15
    },
  ),
)
const tongueShape = surface(
  profile(
    [
      [0, 0, 0, 0],
      [0.021, 0.033, -0.01, 0.01],
      [0.049, 0.035, -0.009, 0.008],
      [0.069, 0.034, -0.022, -0.006],
      [0.086, 0.032, -0.048, -0.026],
      [0.094, 0.023, -0.054, -0.035],
      [0.097, 0, -0.048, -0.048],
    ],
    (p) => {
      p.y -= 0.0025 * Math.exp(-(p.x ** 2) / 0.000028)
    },
  ),
)

function eye(parent: Group, s: number) {
  const socket = new Group()
  parent.add(socket)
  socket.position.set(s * 0.061, 0.018, 0.095)
  socket.rotation.y = s * 0.42
  socket.rotation.z = -s * 0.07
  const open = new Group()
  socket.add(open)
  oval(open, '#522e1e', 0, 0, -0.004, 0.031, 0.028, 0.014)
  oval(open, '#1a1211', 0, 0, 0.001, 0.0255, 0.0238, 0.0155, 0.34)
  oval(open, '#6a3920', -s * 0.002, -0.001, 0.009, 0.021, 0.02, 0.011, 0.31)
  oval(open, '#160e0b', -s * 0.003, 0.002, 0.012, 0.0178, 0.0178, 0.01, 0.25)
  oval(open, '#fffceb', 0.005, 0.009, 0.021, 0.0047, 0.004, 0.0018, -1)
  oval(open, '#efe6ce', -0.009, 0.004, 0.022, 0.0019, 0.0017, 0.001, -1)
  const closed = arc(socket, '#40251a', 0.0025, [-0.022, 0, 0.011], [0, 0.005, 0.013], [0.022, 0, 0.011])
  return { open, closed }
}

export function face(parent: Group, coat: ShaderMaterial) {
  detail(parent, smile, '#29141a')
  pelt(
    parent,
    coat,
    muzzle,
    (p, n, h, c) => {
      c.set(1, 0, 0)
      h.set(p.x * 10, -0.4, -0.72).setLength(0.006)
    },
    'head',
    240000,
  )
  pelt(
    parent,
    coat,
    chin,
    (p, n, h, c) => {
      c.set(1, 0, 0)
      h.set(p.x * 10, -0.55, -0.7).setLength(0.008)
    },
    'head',
  )
  detail(parent, nose, '#211d1c', 0.4)
  const tongue = new Group()
  tongue.position.set(0, -0.083, 0.128)
  parent.add(tongue)
  detail(tongue, tongueShape, '#ed7987', 0.43)
  arc(tongue, '#bd5366', 0.001, [0, 0.006, 0.033], [0, 0.004, 0.049], [0, -0.009, 0.07], [0, -0.031, 0.088])
  for (const s of [-1, 1]) {
    oval(parent, '#120f10', s * 0.02, -0.003, 0.212, 0.008, 0.005, 0.003, -1).rotation.z = s * 0.36
    arc(
      parent,
      '#291a1a',
      0.0026,
      [s * 0.081, -0.032, 0.084],
      [s * 0.069, -0.047, 0.102],
      [s * 0.054, -0.06, 0.129],
      [s * 0.042, -0.063, 0.162],
      [s * 0.024, -0.06, 0.184],
      [0, -0.049, 0.196],
    )
    for (let i = 0; i < 3; i++) {
      oval(
        parent,
        '#745747',
        s * (0.039 + i * 0.004),
        -0.04 + i * 0.006,
        0.184 - 0.004 * i,
        0.0017,
        0.0014,
        0.002,
      )
      arc(
        parent,
        '#ebdbc2',
        0.00036,
        [s * 0.037, -0.04 + i * 0.006, 0.177],
        [s * 0.066, -0.038 + i * 0.005, 0.176 - i * 0.009],
        [s * 0.107, -0.057 + i * 0.007, 0.179 - i * 0.017],
      )
    }
  }
  return { tongue, eyes: [eye(parent, -1), eye(parent, 1)] }
}

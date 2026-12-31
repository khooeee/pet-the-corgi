import { Group } from 'three'
import { arc, oval } from './details.ts'

export function eyes(parent: Group) {
  return [-1, 1].map((s) => {
    const socket = new Group()
    parent.add(socket)
    socket.position.set(s * 0.054, 0.032, 0.092)
    socket.rotation.y = s * 0.39
    socket.rotation.z = -s * 0.1
    const open = new Group()
    socket.scale.set(1.09, 1.09, 1)
    socket.add(open)
    oval(open, '#543727', 0, 0, -0.002, 0.023, 0.019, 0.009)
    oval(open, '#211c1e', 0, 0, -0.001, 0.0202, 0.0168, 0.011, 0.38)
    oval(open, '#784b30', -s * 0.0015, -0.0007, 0.005, 0.0169, 0.015, 0.007, 0.32)
    oval(open, '#17161b', -s * 0.002, 0.001, 0.008, 0.0125, 0.0115, 0.0056, 0.23)
    arc(
      open,
      '#322629',
      0.0019,
      [-0.019, 0, 0.003],
      [-0.011, 0.011, 0.006],
      [0.002, 0.014, 0.007],
      [0.014, 0.009, 0.006],
      [0.02, -0.002, 0.002],
    )
    arc(
      open,
      '#443435',
      0.0011,
      [-0.019, 0, 0.002],
      [-0.007, -0.013, 0.006],
      [0.009, -0.013, 0.006],
      [0.02, -0.002, 0.002],
    )
    // Broken reflections of the sky and a smaller point of direct light.
    oval(open, '#65707b', -0.003, 0.005, 0.013, 0.007, 0.003, 0.0007, -1).rotation.z = -0.2
    oval(open, '#fffbef', 0.002, 0.005, 0.014, 0.0022, 0.0021, 0.001, -1)
    oval(open, '#cfd5de', -0.006, 0.002, 0.014, 0.0011, 0.0012, 0.0006, -1)
    const closed = arc(socket, '#4b3628', 0.0009, [-0.019, 0, 0.006], [0, -0.004, 0.009], [0.02, 0, 0.004])
    closed.visible = false
    socket.traverse((part) => (part.userData.zone = 'eye'))
    return { open, closed, s }
  })
}

import k42 from '../assets/pixel/frames/rbs-k42-six.png'
import team from '../assets/pixel/frames/my-team-six-strip.png'
import blue from '../assets/pixel/frames/robotics-four-blue.png'
import silver from '../assets/pixel/frames/robotics-two-gray.png'
import navy from '../assets/pixel/frames/robotics-four-navy.png'
import night from '../assets/pixel/frames/navy-four-strip.png'

type Slot = { x: number; y: number; w: number; h: number; radius?: number }
export type PhotoFrame = { id: string; name: string; src: string; width: number; height: number; slots: readonly Slot[] }

function frame(id: string, name: string, src: string | { src: string }, width: number, height: number, boxes: readonly (readonly [number, number, number, number, number?])[]): PhotoFrame {
  return { id, name, src: typeof src === 'string' ? src : src.src, width, height, slots: boxes.map(([x, y, w, h, r]) => ({ x: x / width, y: y / height, w: w / width, h: h / height, radius: r && r / width })) }
}

// Slot art and geometry from the original RBS frame catalogue.
export const photoFrames = [
  frame('rbs-k42-six', 'RBS K42', k42, 589, 1024, [97, 369, 643].flatMap((y, row) => [[25, y, 235, row === 1 ? 248 : 246], [318, y, 233, row === 1 ? 248 : 246]] as const)),
  frame('my-team-six-strip', 'My Team', team, 682, 1024, [[47, 79, 285, 344], [361, 128, 284, 343], [47, 467, 285, 343], [361, 512, 285, 344]]),
  frame('robotics-four-blue', 'Robotics 2026 · Xanh', blue, 703, 1024, [[63, 60, 276, 413], [367, 60, 307, 365], [81, 501, 273, 375], [376, 495, 277, 411]]),
  frame('robotics-two-gray', 'Robotics Sóc Sơn · Bạc', silver, 682, 1024, [[58, 99, 566, 334], [58, 603, 566, 335]]),
  frame('robotics-four-navy', 'Robotics Sóc Sơn · Hải quân', navy, 344, 1024, [[29, 58, 287, 229], [29, 294, 287, 230], [29, 530, 287, 230], [29, 767, 287, 229]]),
  frame('navy-four-strip', 'Navy Night', night, 248, 742, [[11, 9, 226, 140, 10], [11, 160, 226, 140, 10], [11, 311, 226, 140, 10], [11, 462, 226, 140, 10]]),
] as const

export function frameById(id?: string) { return photoFrames.find(frame => frame.id === id) }

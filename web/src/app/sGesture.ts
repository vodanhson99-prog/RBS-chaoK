export type StrokePoint = { x: number; y: number; at: number }

// A descending S has three horizontal strokes with alternating directions.
export function isSStroke(points: readonly StrokePoint[]) {
  if (points.length < 9) return false
  const last = points[points.length - 1]
  for (let start = 0; start <= points.length - 9; start++) {
    const first = points[start], elapsed = last.at - first.at, height = last.y - first.y
    if (elapsed < 450 || elapsed > 2200 || height < .13 || height > .65) continue
    const direction = last.x > first.x ? 1 : -1
    if (direction * (last.x - first.x) < .025) continue
    let upper: StrokePoint | undefined, lower: StrokePoint | undefined
    let backtrack = 0
    for (let i = start + 1; i < points.length - 1; i++) {
      const p = points[i], row = (p.y - first.y) / height
      backtrack += Math.max(0, points[i - 1].y - p.y - .012)
      if (row >= .12 && row <= .48 && (!upper || direction * (p.x - upper.x) > 0)) upper = p
      if (upper && p.at > upper.at && row >= .52 && row <= .88 && (!lower || direction * (p.x - lower.x) < 0)) lower = p
    }
    if (!upper || !lower || upper.at >= lower.at || backtrack > height * .32) continue
    if (direction * (upper.x - first.x) >= .055 && direction * (upper.x - lower.x) >= .10 && direction * (last.x - lower.x) >= .055) return true
  }
  return false
}

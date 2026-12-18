// Geometry helpers for involute-ish spur gears (simplified trapezoid teeth).

const circle = (r) => `M ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0 Z`

const circleAt = (cx, cy, r) =>
  `M ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} Z`

/**
 * Path for a gear centred at the origin with a tooth centred on angle 0.
 * Pitch radius = m * z / 2. Use fill-rule="evenodd" so holes cut through.
 */
export function gearPath(z, m, { holes = true } = {}) {
  const r = (m * z) / 2
  const ro = r + m
  const rr = r - 1.25 * m
  const step = (Math.PI * 2) / z
  const pt = (rad, a) => `${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)}`
  let d = ''
  for (let i = 0; i < z; i++) {
    const t = i * step
    const seq = [
      [rr, t - step * 0.5],
      [rr, t - step * 0.27],
      [ro, t - step * 0.13],
      [ro, t + step * 0.13],
      [rr, t + step * 0.27],
    ]
    seq.forEach(([rad, a], j) => {
      d += `${i === 0 && j === 0 ? 'M' : 'L'} ${pt(rad, a)} `
    })
  }
  d += 'Z '

  if (holes) {
    // centre bore
    d += circle(Math.max(3, r * 0.16)) + ' '
    // lightening holes on larger gears
    if (r >= 38) {
      const n = z >= 24 ? 6 : 5
      const hr = r * 0.17
      const hp = r * 0.56
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n
        d += circleAt(hp * Math.cos(a), hp * Math.sin(a), hr) + ' '
      }
    }
  }
  return d.trim()
}

export const pitchRadius = (z, m) => (m * z) / 2

/**
 * Lay out a chain of meshing gears.
 * spec: [{ z, parent?: index, angle?: degrees (direction from parent) }, ...]
 * Returns gears with centre (x, y), and k / c such that
 *   gear angle (deg) = k * driverAngle + c
 */
export function layoutTrain(spec, m, origin = [0, 0]) {
  const gears = []
  spec.forEach((g, i) => {
    const r = pitchRadius(g.z, m)
    if (i === 0 || g.parent == null) {
      gears.push({ ...g, r, x: origin[0], y: origin[1], k: 1, c: 0, depth: 0 })
      return
    }
    const p = gears[g.parent]
    const th = (g.angle * Math.PI) / 180
    const dist = p.r + r
    const x = p.x + dist * Math.cos(th)
    const y = p.y + dist * Math.sin(th)
    const ratio = p.z / g.z
    // phase so a tooth of the parent meets a gap of the child on the centre line
    const mesh = g.angle * (1 + ratio) + 180 + 180 / g.z
    gears.push({
      ...g,
      r,
      x,
      y,
      k: -p.k * ratio,
      c: -p.c * ratio + mesh,
      depth: p.depth + 1,
    })
  })
  return gears
}

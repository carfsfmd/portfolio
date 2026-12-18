import { useEffect, useRef } from 'react'

/*
  Full-page PCB background.
  - Procedural copper traces on a grid (90 / 45 degree routing) ending in pads.
  - Signal pulses travel along traces (gold = power, blue = data).
  - Traces near the cursor light up; clicking anywhere fires a signal burst
    from the nearest traces plus an expanding ring.
*/

const GRID = 26
const HOVER_R = 170

function readColors() {
  const s = getComputedStyle(document.documentElement)
  const v = (name) => s.getPropertyValue(name).trim()
  return {
    trace: v('--canvas-trace'),
    dot: v('--canvas-dot'),
    gold: v('--accent'),
    blue: v('--blue'),
  }
}

function rand(a, b) {
  return a + Math.random() * (b - a)
}

const DIRS = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
]

function buildTraces(w, h) {
  const cols = Math.ceil(w / GRID) + 1
  const rows = Math.ceil(h / GRID) + 1
  const used = new Set()
  const key = (c, r) => c * 10000 + r
  const traces = []
  const count = Math.round((w * h) / 16000)

  for (let n = 0; n < count; n++) {
    let c = Math.floor(rand(0, cols))
    let r = Math.floor(rand(0, rows))
    if (used.has(key(c, r))) continue
    let dir = Math.floor(rand(0, 4)) * 2 // start orthogonal
    const pts = [[c, r]]
    used.add(key(c, r))
    const segs = Math.floor(rand(2, 6))

    for (let s = 0; s < segs; s++) {
      const len = Math.floor(rand(2, 9))
      let ok = true
      for (let i = 0; i < len; i++) {
        const nc = c + DIRS[dir][0]
        const nr = r + DIRS[dir][1]
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || used.has(key(nc, nr))) {
          ok = false
          break
        }
        c = nc
        r = nr
        used.add(key(c, r))
      }
      pts.push([c, r])
      if (!ok) break
      // turn 45 degrees left or right
      dir = (dir + (Math.random() < 0.5 ? 1 : 7)) % 8
    }

    // drop degenerate traces
    const clean = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1])
    if (clean.length < 2) continue

    const points = clean.map(([pc, pr]) => [pc * GRID, pr * GRID])
    const lengths = [0]
    for (let i = 1; i < points.length; i++) {
      const dx = points[i][0] - points[i - 1][0]
      const dy = points[i][1] - points[i - 1][1]
      lengths.push(lengths[i - 1] + Math.hypot(dx, dy))
    }
    traces.push({
      points,
      lengths,
      total: lengths[lengths.length - 1],
      heat: 0,
      kind: Math.random() < 0.6 ? 'gold' : 'blue',
    })
  }
  return traces
}

function pointAt(trace, d) {
  const { points, lengths } = trace
  for (let i = 1; i < points.length; i++) {
    if (d <= lengths[i]) {
      const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)
      return [
        points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t,
        points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t,
      ]
    }
  }
  return points[points.length - 1]
}

function distToTrace(trace, x, y) {
  let best = Infinity
  const p = trace.points
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1]
    const [bx, by] = p[i]
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2))
    const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy))
    if (d < best) best = d
  }
  return best
}

function tracePath(ctx, trace) {
  const p = trace.points
  ctx.moveTo(p[0][0], p[0][1])
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1])
}

export default function CircuitField() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    let traces = []
    let pulses = []
    let rings = []
    let colors = readColors()
    const base = document.createElement('canvas')
    const mouse = { x: -9999, y: -9999 }
    let raf = 0
    let last = performance.now()

    const renderBase = () => {
      base.width = w * dpr
      base.height = h * dpr
      const b = base.getContext('2d')
      b.setTransform(dpr, 0, 0, dpr, 0, 0)
      b.clearRect(0, 0, w, h)
      // grid dots
      b.fillStyle = colors.dot
      for (let x = 0; x < w; x += GRID) {
        for (let y = 0; y < h; y += GRID) b.fillRect(x - 0.5, y - 0.5, 1, 1)
      }
      // traces
      b.strokeStyle = colors.trace
      b.lineWidth = 1.2
      b.lineJoin = 'round'
      b.beginPath()
      for (const t of traces) tracePath(b, t)
      b.stroke()
      // pads
      b.fillStyle = colors.trace
      for (const t of traces) {
        const [sx, sy] = t.points[0]
        const [ex, ey] = t.points[t.points.length - 1]
        b.beginPath()
        b.arc(sx, sy, 2.4, 0, Math.PI * 2)
        b.arc(ex, ey, 3, 0, Math.PI * 2)
        b.fill()
      }
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      traces = buildTraces(w, h)
      pulses = []
      renderBase()
      if (reduce) drawFrame(0)
    }

    const spawnPulse = (trace, speed) => {
      pulses.push({ trace, d: 0, speed: speed || rand(70, 160) })
    }

    const drawFrame = (dt) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(base, 0, 0, w, h)

      // hover heat
      for (const t of traces) {
        const d = distToTrace(t, mouse.x, mouse.y)
        const target = d < HOVER_R ? 1 - d / HOVER_R : 0
        t.heat += (target - t.heat) * Math.min(1, dt * 8)
        if (t.heat > 0.02) {
          const col = t.kind === 'gold' ? colors.gold : colors.blue
          ctx.globalAlpha = t.heat * 0.75
          ctx.strokeStyle = col
          ctx.lineWidth = 1.4
          ctx.shadowColor = col
          ctx.shadowBlur = 10 * t.heat
          ctx.beginPath()
          tracePath(ctx, t)
          ctx.stroke()
          const [ex, ey] = t.points[t.points.length - 1]
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.arc(ex, ey, 3.2, 0, Math.PI * 2)
          ctx.fill()
          // hot traces occasionally emit a pulse
          if (!reduce && Math.random() < t.heat * dt * 1.6) spawnPulse(t, rand(120, 220))
        }
      }
      ctx.shadowBlur = 0
      ctx.globalAlpha = 1

      // ambient pulses
      if (!reduce && traces.length && Math.random() < dt * 2.2 && pulses.length < 40) {
        spawnPulse(traces[Math.floor(Math.random() * traces.length)])
      }

      // pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]
        p.d += p.speed * dt
        if (p.d > p.trace.total) {
          pulses.splice(i, 1)
          continue
        }
        const col = p.trace.kind === 'gold' ? colors.gold : colors.blue
        const [x, y] = pointAt(p.trace, p.d)
        const [tx, ty] = pointAt(p.trace, Math.max(0, p.d - 22))
        const grad = ctx.createLinearGradient(tx, ty, x, y)
        grad.addColorStop(0, 'transparent')
        grad.addColorStop(1, col)
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(tx, ty)
        ctx.lineTo(x, y)
        ctx.stroke()
        ctx.fillStyle = col
        ctx.shadowColor = col
        ctx.shadowBlur = 8
        ctx.beginPath()
        ctx.arc(x, y, 1.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      }

      // click rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]
        r.t += dt
        const k = r.t / 0.9
        if (k >= 1) {
          rings.splice(i, 1)
          continue
        }
        ctx.strokeStyle = colors.gold
        ctx.globalAlpha = (1 - k) * 0.6
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(r.x, r.y, 10 + k * 220, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([3, 6])
        ctx.beginPath()
        ctx.arc(r.x, r.y, 4 + k * 120, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
      }
      ctx.globalAlpha = 1
    }

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      drawFrame(dt)
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }
    const onDown = (e) => {
      if (reduce) return
      // ignore clicks on interactive widgets that handle their own drag
      if (e.target instanceof Element && e.target.closest('[data-no-burst]')) return
      rings.push({ x: e.clientX, y: e.clientY, t: 0 })
      const near = traces
        .map((t) => [t, distToTrace(t, e.clientX, e.clientY)])
        .filter(([, d]) => d < 260)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 14)
      for (const [t] of near) spawnPulse(t, rand(180, 320))
    }
    const onVisibility = () => {
      if (reduce) return
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }

    const themeObserver = new MutationObserver(() => {
      colors = readColors()
      renderBase()
      if (reduce) drawFrame(0)
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    resize()
    let resizeTimer
    const onResize = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(resize, 150)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVisibility)
    if (!reduce) raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(resizeTimer)
      themeObserver.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={canvasRef} className="circuit-field" aria-hidden="true" />
}

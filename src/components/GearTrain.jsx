import { useEffect, useMemo, useRef, useState } from 'react'
import { gearPath, layoutTrain } from '../lib/gear.js'
import './GearTrain.css'

const MODULE = 5
const SPEC = [
  { z: 28, label: 'DRIVE' },
  { z: 14, parent: 0, angle: -32 },
  { z: 20, parent: 1, angle: 38 },
  { z: 10, parent: 0, angle: 128 },
  { z: 22, parent: 2, angle: 108 },
  { z: 12, parent: 3, angle: 118 },
]
const IDLE = 14 // deg / s on the driver
const MAX_W = 480 // deg / s cap on the driver (80 rpm)
const KICK = 240 // deg / s added per torque press
const KICK_COOLDOWN = 600 // ms between torque presses

export default function GearTrain() {
  const gears = useMemo(() => layoutTrain(SPEC, MODULE, [200, 200]), [])
  const paths = useMemo(() => gears.map((g) => gearPath(g.z, MODULE)), [gears])
  const view = useMemo(() => {
    const pad = 14
    const xs = gears.flatMap((g) => [g.x - g.r - MODULE - pad, g.x + g.r + MODULE + pad])
    const ys = gears.flatMap((g) => [g.y - g.r - MODULE - pad, g.y + g.r + MODULE + pad])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return [minX, minY, Math.max(...xs) - minX, Math.max(...ys) - minY]
  }, [gears])

  const svgRef = useRef(null)
  const groupRefs = useRef([])
  const rpmRef = useRef(null)
  const state = useRef({ a0: 0, w: IDLE, dir: 1, drag: null, lastSample: 0 })
  const [hover, setHover] = useState(null)
  const [dir, setDir] = useState(1)
  const [cooling, setCooling] = useState(false)
  const coolTimer = useRef(0)

  useEffect(() => () => clearTimeout(coolTimer.current), [])

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = state.current
    let raf = 0
    let last = performance.now()
    let readoutTimer = 0

    const apply = () => {
      gears.forEach((g, i) => {
        const el = groupRefs.current[i]
        if (!el) return
        const a = g.k * s.a0 + g.c
        el.setAttribute('transform', `translate(${g.x} ${g.y}) rotate(${a.toFixed(3)})`)
      })
    }

    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!s.drag) {
        // relax toward idle speed (inertia + motor)
        const target = IDLE * s.dir
        s.w += (target - s.w) * Math.min(1, dt * 0.9)
        s.a0 += s.w * dt
      }
      apply()
      readoutTimer += dt
      if (readoutTimer > 0.1 && rpmRef.current) {
        readoutTimer = 0
        rpmRef.current.textContent = (s.w / 6).toFixed(1).padStart(6, ' ')
      }
      raf = requestAnimationFrame(loop)
    }

    apply()
    if (!reduce) raf = requestAnimationFrame(loop)
    else s.w = 0
    return () => cancelAnimationFrame(raf)
  }, [gears])

  const toLocal = (e) => {
    const svg = svgRef.current
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    return [p.x, p.y]
  }

  const angleTo = (g, e) => {
    const [x, y] = toLocal(e)
    return (Math.atan2(y - g.y, x - g.x) * 180) / Math.PI
  }

  const onPointerDown = (i) => (e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const s = state.current
    const g = gears[i]
    s.drag = {
      i,
      prevPointer: angleTo(g, e),
      gearAngle: g.k * s.a0 + g.c,
      t: performance.now(),
    }
    s.w = 0
  }

  const onPointerMove = (i) => (e) => {
    const s = state.current
    if (!s.drag || s.drag.i !== i) return
    const g = gears[i]
    const now = performance.now()
    const pa = angleTo(g, e)
    let delta = pa - s.drag.prevPointer
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    s.drag.prevPointer = pa
    s.drag.gearAngle += delta
    const newA0 = (s.drag.gearAngle - g.c) / g.k
    const dt = Math.max(1, now - s.drag.t) / 1000
    const inst = (newA0 - s.a0) / dt
    s.w = s.w * 0.6 + inst * 0.4
    s.drag.t = now
    s.a0 = newA0
  }

  const onPointerUp = (e) => {
    const s = state.current
    if (!s.drag) return
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // already released
    }
    s.drag = null
    // keep the flick direction
    if (Math.abs(s.w) > 4) {
      s.dir = Math.sign(s.w)
      setDir(s.dir)
    }
    s.w = Math.max(-MAX_W, Math.min(MAX_W, s.w))
  }

  const reverse = () => {
    const s = state.current
    s.dir *= -1
    s.w = -s.w
    setDir(s.dir)
  }

  const kick = () => {
    if (cooling) return
    const s = state.current
    s.w = Math.max(-MAX_W, Math.min(MAX_W, s.w + KICK * s.dir))
    setCooling(true)
    coolTimer.current = setTimeout(() => setCooling(false), KICK_COOLDOWN)
  }

  const info = hover != null ? gears[hover] : null

  return (
    <figure className="gears panel" data-no-burst>
      <div className="gears__hud mono" aria-hidden="true">
        <span>
          <i className="led" /> GEARBOX // TRAIN-06
        </span>
        <span>
          DRV <b ref={rpmRef}>{(IDLE / 6).toFixed(1)}</b> rpm
        </span>
      </div>

      <svg
        ref={svgRef}
        className="gears__svg"
        viewBox={view.join(' ')}
        role="img"
        aria-label="Interactive gear train. Drag any gear to drive the mechanism."
      >
        <defs>
          <radialGradient id="gear-fill" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.04" />
          </radialGradient>
          <radialGradient id="gear-fill-blue" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="var(--blue)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--blue)" stopOpacity="0.04" />
          </radialGradient>
          <pattern id="gear-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--line)" strokeWidth="0.6" />
          </pattern>
        </defs>

        <rect x={view[0]} y={view[1]} width={view[2]} height={view[3]} fill="url(#gear-grid)" opacity="0.6" />

        {/* centre-line links between meshing gears */}
        {gears.map((g, i) =>
          g.parent == null ? null : (
            <line
              key={`l${i}`}
              x1={gears[g.parent].x}
              y1={gears[g.parent].y}
              x2={g.x}
              y2={g.y}
              className="gears__link"
            />
          )
        )}

        {gears.map((g, i) => {
          const blue = g.depth % 2 === 1
          const active = hover === i
          return (
            <g
              key={i}
              className={'gears__gear' + (blue ? ' gears__gear--blue' : '') + (active ? ' is-active' : '')}
              onPointerDown={onPointerDown(i)}
              onPointerMove={onPointerMove(i)}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover((h) => (h === i ? null : h))}
            >
              <circle
                cx={g.x}
                cy={g.y}
                r={g.r}
                className="gears__pitch"
              />
              <g ref={(el) => (groupRefs.current[i] = el)}>
                <path
                  d={paths[i]}
                  fillRule="evenodd"
                  fill={blue ? 'url(#gear-fill-blue)' : 'url(#gear-fill)'}
                  className="gears__body"
                />
                <line x1={g.r * 0.18} y1="0" x2={g.r - MODULE * 1.6} y2="0" className="gears__marker" />
              </g>
              <circle cx={g.x} cy={g.y} r="2.2" className="gears__axle" />
            </g>
          )
        })}
      </svg>

      <figcaption className="gears__footer mono">
        <span className="gears__info">
          {info ? (
            <>
              G{gears.indexOf(info) + 1} · z={info.z} · i={(SPEC[0].z / info.z).toFixed(2)} ·{' '}
              {info.k > 0 ? 'CW' : 'CCW'}
            </>
          ) : (
            <>drag a gear · flick to spin</>
          )}
        </span>
        <span className="gears__controls">
          <button type="button" className="btn btn--sm" onClick={reverse}>
            {dir > 0 ? '↻' : '↺'} reverse
          </button>
          <button type="button" className="btn btn--sm" onClick={kick} disabled={cooling}>
            ⚡ torque
          </button>
        </span>
      </figcaption>
    </figure>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import './BlochSphere.css'

/*
  Interactive single-qubit Bloch sphere.
  - Drag on the sphere to set the state |psi> = cos(t/2)|0> + e^{i p} sin(t/2)|1>
  - Drag outside the sphere (or the empty area) to orbit the camera
  - Apply gates (animated rotations), measure (collapse + histogram)
*/

const SIZE = 320
const R = 118
const CX = SIZE / 2
const CY = SIZE / 2 + 4
const SQ = Math.SQRT1_2

const GATES = {
  H: { axis: [SQ, 0, SQ], angle: Math.PI, hint: 'Hadamard · superposition' },
  X: { axis: [1, 0, 0], angle: Math.PI, hint: 'Pauli-X · bit flip' },
  Y: { axis: [0, 1, 0], angle: Math.PI, hint: 'Pauli-Y' },
  Z: { axis: [0, 0, 1], angle: Math.PI, hint: 'Pauli-Z · phase flip' },
  S: { axis: [0, 0, 1], angle: Math.PI / 2, hint: 'S · π/2 phase' },
  T: { axis: [0, 0, 1], angle: Math.PI / 4, hint: 'T · π/4 phase' },
}

function rotate(v, axis, a) {
  // Rodrigues' rotation formula
  const [x, y, z] = v
  const [kx, ky, kz] = axis
  const c = Math.cos(a)
  const s = Math.sin(a)
  const dot = kx * x + ky * y + kz * z
  return [
    x * c + (ky * z - kz * y) * s + kx * dot * (1 - c),
    y * c + (kz * x - kx * z) * s + ky * dot * (1 - c),
    z * c + (kx * y - ky * x) * s + kz * dot * (1 - c),
  ]
}

function normalize(v) {
  const l = Math.hypot(...v) || 1
  return v.map((n) => n / l)
}

function makeProjector(yaw, pitch) {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const project = ([x, y, z]) => {
    const x1 = x * cy - y * sy
    const y1 = x * sy + y * cy
    const up = z * cp + y1 * sp
    const depth = -z * sp + y1 * cp // >0 = behind the sphere centre
    return [CX + R * x1, CY - R * up, depth]
  }
  const unproject = (sx, sy2) => {
    let u = (sx - CX) / R
    let v = (CY - sy2) / R
    const l = Math.hypot(u, v)
    if (l > 1) {
      u /= l
      v /= l
    }
    const d = -Math.sqrt(Math.max(0, 1 - u * u - v * v))
    const z = v * cp - d * sp
    const y1 = v * sp + d * cp
    const x = u * cy + y1 * sy
    const y = -u * sy + y1 * cy
    return normalize([x, y, z])
  }
  return { project, unproject }
}

function circlePoints(fn, n = 72) {
  const pts = []
  for (let i = 0; i <= n; i++) pts.push(fn((i / n) * Math.PI * 2))
  return pts
}

function splitPath(points) {
  // returns [frontPath, backPath]
  let front = ''
  let back = ''
  let prev = null
  for (const [x, y, d] of points) {
    const isBack = d > 0
    const cmdF = prev === false ? 'L' : 'M'
    const cmdB = prev === true ? 'L' : 'M'
    if (isBack) back += `${cmdB}${x.toFixed(1)} ${y.toFixed(1)} `
    else front += `${cmdF}${x.toFixed(1)} ${y.toFixed(1)} `
    prev = isBack
  }
  return [front, back]
}

const fmt = (n) => (Math.abs(n) < 0.005 ? '0.00' : n.toFixed(2))

export default function BlochSphere() {
  const [vec, setVec] = useState([0, 0, 1])
  const [cam, setCam] = useState({ yaw: -0.6, pitch: 0.32 })
  const [counts, setCounts] = useState([0, 0])
  const [log, setLog] = useState([])
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [hint, setHint] = useState('drag the vector · orbit outside the sphere')
  const svgRef = useRef(null)
  const drag = useRef(null)
  const anim = useRef(0)

  useEffect(() => () => cancelAnimationFrame(anim.current), [])

  const { project, unproject } = makeProjector(cam.yaw, cam.pitch)

  const toLocal = (e) => {
    const svg = svgRef.current
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM().inverse())
    return [p.x, p.y]
  }

  const onDown = (e) => {
    if (busy) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const [x, y] = toLocal(e)
    const inside = Math.hypot(x - CX, y - CY) <= R + 6
    drag.current = inside
      ? { mode: 'state' }
      : { mode: 'orbit', x, y, yaw: cam.yaw, pitch: cam.pitch }
    if (inside) setVec(unproject(x, y))
  }

  const onMove = (e) => {
    const d = drag.current
    if (!d) return
    const [x, y] = toLocal(e)
    if (d.mode === 'state') {
      setVec(unproject(x, y))
    } else {
      setCam({
        yaw: d.yaw + (x - d.x) * 0.01,
        pitch: Math.max(-1.2, Math.min(1.2, d.pitch + (y - d.y) * 0.01)),
      })
    }
  }

  const onUp = () => {
    drag.current = null
  }

  const animateTo = useCallback((from, axis, angle, then) => {
    cancelAnimationFrame(anim.current)
    setBusy(true)
    const start = performance.now()
    const dur = 520
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur)
      const e = 1 - Math.pow(1 - t, 3)
      setVec(rotate(from, axis, angle * e))
      if (t < 1) anim.current = requestAnimationFrame(step)
      else {
        setBusy(false)
        then?.()
      }
    }
    anim.current = requestAnimationFrame(step)
  }, [])

  const applyGate = (name) => {
    if (busy) return
    const g = GATES[name]
    setHint(g.hint)
    setLog((l) => [...l.slice(-9), name])
    animateTo(vec, g.axis, g.angle)
  }

  const measure = () => {
    if (busy) return
    const p0 = (1 + vec[2]) / 2
    const outcome = Math.random() < p0 ? 0 : 1
    const target = outcome === 0 ? [0, 0, 1] : [0, 0, -1]
    // rotate along the great circle from the current vector to the pole
    const axisRaw = [
      vec[1] * target[2] - vec[2] * target[1],
      vec[2] * target[0] - vec[0] * target[2],
      vec[0] * target[1] - vec[1] * target[0],
    ]
    const sinA = Math.hypot(...axisRaw)
    const cosA = vec[0] * target[0] + vec[1] * target[1] + vec[2] * target[2]
    const angle = Math.atan2(sinA, cosA)
    const axis = sinA < 1e-6 ? [1, 0, 0] : axisRaw.map((n) => n / sinA)
    setHint(`measured |${outcome}⟩ with p = ${(outcome === 0 ? p0 : 1 - p0).toFixed(2)}`)
    setLog((l) => [...l.slice(-9), `M→${outcome}`])
    setFlash(outcome)
    animateTo(vec, axis, angle, () => {
      setVec(target)
      setCounts((c) => (outcome === 0 ? [c[0] + 1, c[1]] : [c[0], c[1] + 1]))
      setTimeout(() => setFlash(null), 400)
    })
  }

  const reset = () => {
    cancelAnimationFrame(anim.current)
    setBusy(false)
    setVec([0, 0, 1])
    setCounts([0, 0])
    setLog([])
    setHint('reset to |0⟩')
  }

  // --- derived state
  const [x, y, z] = vec
  const theta = Math.acos(Math.max(-1, Math.min(1, z)))
  let phi = Math.atan2(y, x)
  if (phi < 0) phi += Math.PI * 2
  const a = Math.cos(theta / 2)
  const b = Math.sin(theta / 2)
  const p0 = a * a
  const p1 = b * b
  const total = counts[0] + counts[1]

  // --- geometry
  const equator = splitPath(circlePoints((t) => project([Math.cos(t), Math.sin(t), 0])))
  const meridianXZ = splitPath(circlePoints((t) => project([Math.cos(t), 0, Math.sin(t)])))
  const meridianYZ = splitPath(circlePoints((t) => project([0, Math.cos(t), Math.sin(t)])))
  const tip = project(vec)
  const shadow = project([x, y, 0])
  const origin = project([0, 0, 0])
  const axes = [
    { v: [0, 0, 1.18], label: '|0⟩' },
    { v: [0, 0, -1.18], label: '|1⟩' },
    { v: [1.22, 0, 0], label: '|+⟩' },
    { v: [0, 1.22, 0], label: '|+i⟩' },
  ]

  return (
    <div className="bloch panel" data-no-burst>
      <div className="bloch__hud mono">
        <span>
          <i className="led led--blue" /> QPU // QUBIT q[0]
        </span>
        <span>
          θ {((theta * 180) / Math.PI).toFixed(0).padStart(3, ' ')}° · φ{' '}
          {((phi * 180) / Math.PI).toFixed(0).padStart(3, ' ')}°
        </span>
      </div>

      <div className="bloch__body">
        <svg
          ref={svgRef}
          className={'bloch__svg' + (flash != null ? ' is-flash' : '')}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="img"
          aria-label={`Bloch sphere. Probability of zero ${(p0 * 100).toFixed(0)} percent.`}
        >
          <defs>
            <radialGradient id="bloch-shade" cx="38%" cy="32%" r="75%">
              <stop offset="0%" stopColor="var(--blue)" stopOpacity="0.2" />
              <stop offset="70%" stopColor="var(--blue)" stopOpacity="0.04" />
              <stop offset="100%" stopColor="var(--blue)" stopOpacity="0.12" />
            </radialGradient>
          </defs>

          <circle cx={CX} cy={CY} r={R} className="bloch__sphere" fill="url(#bloch-shade)" />

          {[equator, meridianXZ, meridianYZ].map(([front, back], i) => (
            <g key={i}>
              <path d={back} className="bloch__ring bloch__ring--back" />
              <path d={front} className={'bloch__ring' + (i === 0 ? ' bloch__ring--eq' : '')} />
            </g>
          ))}

          {axes.map(({ v, label }) => {
            const [ax, ay, ad] = project(v)
            return (
              <g key={label} opacity={ad > 0.3 ? 0.45 : 1}>
                <line x1={origin[0]} y1={origin[1]} x2={ax} y2={ay} className="bloch__axis" />
                <text x={ax} y={ay} className="bloch__label" dy="0.35em" textAnchor="middle">
                  {label}
                </text>
              </g>
            )
          })}

          {/* projection onto the equatorial plane */}
          <line x1={origin[0]} y1={origin[1]} x2={shadow[0]} y2={shadow[1]} className="bloch__shadow" />
          <line x1={tip[0]} y1={tip[1]} x2={shadow[0]} y2={shadow[1]} className="bloch__shadow" />

          {/* state vector */}
          <line x1={origin[0]} y1={origin[1]} x2={tip[0]} y2={tip[1]} className="bloch__vec" />
          <circle cx={tip[0]} cy={tip[1]} r={tip[2] > 0 ? 5 : 7} className="bloch__tip" />
          <circle cx={tip[0]} cy={tip[1]} r="16" className="bloch__tip-halo" />
          <circle cx={origin[0]} cy={origin[1]} r="2.5" className="bloch__origin" />
        </svg>

        <div className="bloch__panel">
          <p className="bloch__ket mono">
            |ψ⟩ = <b>{fmt(a)}</b>|0⟩ + <b>{fmt(b)}</b>e<sup>i{fmt(phi)}</sup>|1⟩
          </p>

          <div className="bloch__probs">
            {[p0, p1].map((p, i) => (
              <div className="bloch__prob" key={i}>
                <span className="mono">P(|{i}⟩)</span>
                <span className="bloch__bar">
                  <span style={{ width: `${p * 100}%` }} data-i={i} />
                </span>
                <span className="mono bloch__pct">{(p * 100).toFixed(0)}%</span>
              </div>
            ))}
          </div>

          <div className="bloch__gates" role="group" aria-label="Quantum gates">
            {Object.keys(GATES).map((g) => (
              <button
                key={g}
                type="button"
                className="bloch__gate mono"
                onClick={() => applyGate(g)}
                disabled={busy}
                title={GATES[g].hint}
              >
                {g}
              </button>
            ))}
            <button type="button" className="bloch__gate bloch__gate--measure mono" onClick={measure} disabled={busy}>
              ⌖ measure
            </button>
          </div>

          <div className="bloch__shots">
            <div className="bloch__shots-head mono">
              <span>shots: {total}</span>
              <button type="button" className="bloch__reset mono" onClick={reset}>
                reset
              </button>
            </div>
            <div className="bloch__hist">
              {counts.map((c, i) => (
                <div className="bloch__col" key={i} data-flash={flash === i}>
                  <span
                    className="bloch__col-fill"
                    data-i={i}
                    style={{ height: total ? `${(c / total) * 100}%` : '0%' }}
                  />
                  <span className="bloch__col-label mono">
                    |{i}⟩ {c}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="bloch__log mono" aria-live="polite">
            <span className="bloch__log-circuit">q[0]: ─{log.length ? log.map((g) => `[${g}]`).join('─') : '──'}─</span>
            <span className="bloch__hint">› {hint}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

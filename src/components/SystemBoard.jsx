import { useState } from 'react'
import { qa, quote } from '../data.js'
import './SystemBoard.css'

/*
  A small motherboard. Each chip is a module of the profile;
  hover / focus / click a chip to route its signal to the readout.
*/

const CHIPS = [
  {
    id: 'cpu',
    code: 'U1 · CORE',
    name: 'CPU',
    x: 255, y: 115, w: 130, h: 130,
    pins: 8,
    content: { title: qa[2]?.label, body: qa[2]?.body },
  },
  {
    id: 'io',
    code: 'U2 · I/O',
    name: 'BUILD',
    x: 470, y: 50, w: 120, h: 76,
    pins: 5,
    content: { title: qa[0]?.label, body: qa[0]?.body },
  },
  {
    id: 'mem',
    code: 'U3 · MEM',
    name: 'LOC',
    x: 50, y: 50, w: 120, h: 76,
    pins: 5,
    content: { title: qa[1]?.label, body: qa[1]?.body },
  },
  {
    id: 'rom',
    code: 'U4 · ROM',
    name: 'TRUST',
    x: 50, y: 236, w: 120, h: 76,
    pins: 5,
    content: { title: quote.line, body: quote.body },
  },
  {
    id: 'qpu',
    code: 'U5 · QPU',
    name: 'QUBIT',
    x: 470, y: 236, w: 120, h: 76,
    pins: 5,
    content: {
      title: 'Quantum co-processor',
      body: 'An interactive single-qubit simulator lives further down this page. Rotate the state on the Bloch sphere, apply gates and collapse it with a measurement.',
      href: '#quantum',
      cta: 'jump to qubit ↓',
    },
  },
]

// Orthogonal traces from each peripheral to the CPU (a few parallel lanes each)
const BUS = {
  io: (o) => `M 470 ${78 + o} H ${430 - o} V ${150 + o} H 385`,
  mem: (o) => `M 170 ${78 + o} H ${210 + o} V ${150 + o} H 255`,
  rom: (o) => `M 170 ${264 + o} H ${210 + o} V ${210 + o} H 255`,
  qpu: (o) => `M 470 ${264 + o} H ${430 - o} V ${210 + o} H 385`,
}

function Chip({ chip, active, onSelect }) {
  const { x, y, w, h, pins } = chip
  const pinEls = []
  const pinLen = 6
  for (let i = 0; i < pins; i++) {
    const px = x + ((i + 1) * w) / (pins + 1)
    const py = y + ((i + 1) * h) / (pins + 1)
    pinEls.push(
      <rect key={`t${i}`} x={px - 2} y={y - pinLen} width="4" height={pinLen} />,
      <rect key={`b${i}`} x={px - 2} y={y + h} width="4" height={pinLen} />
    )
    if (chip.id === 'cpu') {
      pinEls.push(
        <rect key={`l${i}`} x={x - pinLen} y={py - 2} width={pinLen} height="4" />,
        <rect key={`r${i}`} x={x + w} y={py - 2} width={pinLen} height="4" />
      )
    }
  }
  return (
    <g
      className={'board__chip' + (active ? ' is-active' : '') + (chip.id === 'qpu' ? ' board__chip--q' : '')}
      tabIndex={0}
      role="button"
      aria-pressed={active}
      aria-label={`${chip.code}: ${chip.content.title}`}
      onPointerEnter={() => onSelect(chip.id)}
      onFocus={() => onSelect(chip.id)}
      onClick={() => onSelect(chip.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(chip.id)
        }
      }}
    >
      <g className="board__pins">{pinEls}</g>
      <rect x={x} y={y} width={w} height={h} rx="3" className="board__die" />
      {chip.id === 'cpu' && (
        <rect x={x + 22} y={y + 22} width={w - 44} height={h - 44} rx="2" className="board__core" />
      )}
      <circle cx={x + 9} cy={y + 9} r="2.5" className="board__notch" />
      <text x={x + w / 2} y={y + h / 2 - 4} textAnchor="middle" className="board__name">
        {chip.name}
      </text>
      <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" className="board__code">
        {chip.code}
      </text>
    </g>
  )
}

export default function SystemBoard() {
  const [active, setActive] = useState('cpu')
  const chip = CHIPS.find((c) => c.id === active)

  return (
    <div className="board panel spot">
      <div className="board__grid">
        <svg className="board__svg" viewBox="0 0 640 360" aria-label="System board: select a chip to read about it">
          <defs>
            <pattern id="board-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.8" fill="var(--line-strong)" />
            </pattern>
          </defs>
          <rect x="6" y="6" width="628" height="348" rx="6" className="board__pcb" />
          <rect x="6" y="6" width="628" height="348" rx="6" fill="url(#board-dots)" opacity="0.6" />

          {/* mounting holes */}
          {[[22, 22], [618, 22], [22, 338], [618, 338]].map(([cx, cy]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="6" className="board__hole" />
          ))}

          {/* buses */}
          {Object.entries(BUS).map(([id, fn]) => (
            <g key={id} className={'board__bus' + (active === id || active === 'cpu' ? ' is-live' : '')}>
              {[0, 8, 16].map((o) => (
                <path key={o} d={fn(o)} />
              ))}
            </g>
          ))}

          {/* passives */}
          {[[220, 300], [236, 300], [252, 300], [388, 300], [404, 300], [420, 300]].map(([px, py]) => (
            <rect key={`${px}-${py}`} x={px} y={py} width="9" height="18" rx="1.5" className="board__cap" />
          ))}
          <text x="320" y="330" textAnchor="middle" className="board__silk">
            CD-PORTFOLIO REV 2.0 · CRITICAL SYSTEMS
          </text>
          <text x="320" y="40" textAnchor="middle" className="board__silk">
            ◇ HOVER A CHIP TO ROUTE SIGNAL ◇
          </text>

          {CHIPS.map((c) => (
            <Chip key={c.id} chip={c} active={active === c.id} onSelect={setActive} />
          ))}
        </svg>

        <div className="board__readout" aria-live="polite">
          <p className="board__readout-code mono">
            <i className={'led' + (chip.id === 'qpu' ? ' led--blue' : '')} /> {chip.code} › readout
          </p>
          <h3 className="board__readout-title" key={chip.id}>
            {chip.content.title}
          </h3>
          <p className="board__readout-body" key={`${chip.id}-b`}>
            {chip.content.body}
          </p>
          {chip.content.href && (
            <a className="btn btn--sm btn--blue board__readout-cta" href={chip.content.href}>
              {chip.content.cta}
            </a>
          )}
          <div className="board__selector mono" role="group" aria-label="Select chip">
            {CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={active === c.id ? 'is-active' : ''}
                onClick={() => setActive(c.id)}
              >
                {c.code.split(' · ')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

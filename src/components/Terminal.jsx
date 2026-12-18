import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { profile, projects, universityProjects, currently, experience } from '../data.js'
import './Terminal.css'

const PROMPT_USER = 'guest'
const HOST = 'carlos-diogo'

const BOOT = [
  ['ok', 'Mounted /dev/portfolio'],
  ['ok', 'Started watchdog.service — fault monitor'],
  ['ok', 'Reached target critical-systems.target'],
  ['info', "Type 'help' to list commands. Tab completes, ↑/↓ browse history."],
]

const allProjects = [...projects, ...universityProjects]

function skills() {
  const set = new Map()
  for (const p of projects) for (const s of p.stack || []) set.set(s, (set.get(s) || 0) + 1)
  return [...set.entries()].sort((a, b) => b[1] - a[1])
}

const FILES = {
  'about.txt': () => [profile.intro, '', profile.bio],
  'contact.txt': () => [
    `email     ${profile.email}`,
    `github    ${profile.github}`,
    `linkedin  ${profile.linkedin}`,
  ],
  'now.log': () => currently.map((c, i) => `[${String(i + 1).padStart(2, '0')}] ${c}`),
}

export default function Terminal() {
  const navigate = useNavigate()
  const [lines, setLines] = useState([])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState([])
  const [hIndex, setHIndex] = useState(-1)
  const inputRef = useRef(null)
  const scrollRef = useRef(null)

  const commands = useMemo(() => {
    const out = (text, kind = 'out') => ({ kind, text })
    const cmds = {
      help: {
        desc: 'list available commands',
        run: () => [
          out('available commands:', 'info'),
          ...Object.entries(cmds).map(([name, c]) => out(`  ${name.padEnd(10)} ${c.desc}`)),
        ],
      },
      whoami: {
        desc: 'identify the operator',
        run: () => [out(`${profile.name} — ${profile.role} / ${profile.focus}`), out(profile.location, 'dim')],
      },
      ls: {
        desc: 'list files',
        run: () => [out(Object.keys(FILES).join('    ') + '    projects/')],
      },
      cat: {
        desc: 'print a file (cat about.txt)',
        run: (args) => {
          const f = args[0]
          if (!f) return [out('usage: cat <file>', 'err')]
          if (f.replace(/\/$/, '') === 'projects') return [out('cat: projects: Is a directory', 'err')]
          if (!FILES[f]) return [out(`cat: ${f}: No such file or directory`, 'err')]
          return FILES[f]().map((t) => out(t))
        },
      },
      projects: {
        desc: 'list projects (projects <id> opens one)',
        run: (args) => {
          if (args[0]) {
            const p = allProjects.find((x) => x.id === args[0])
            if (!p) return [out(`projects: unknown id '${args[0]}'`, 'err')]
            setTimeout(() => navigate(`/projects`), 450)
            return [out(`opening ${p.title}…`, 'info')]
          }
          return allProjects.map((p) =>
            out(`  ${p.id.padEnd(30)} ${p.period || ''}`)
          )
        },
      },
      stack: {
        desc: 'technologies used across projects',
        run: () =>
          skills().map(([s, n]) => out(`  ${s.padEnd(26)} ${'■'.repeat(n)}${'·'.repeat(Math.max(0, 4 - n))}`)),
      },
      experience: {
        desc: 'work history',
        run: () => experience.map((e) => out(`  ${e.period.padEnd(22)} ${e.role} @ ${e.org}`)),
      },
      cv: {
        desc: 'open the CV page',
        run: () => {
          setTimeout(() => navigate('/cv'), 350)
          return [out('loading /cv …', 'info')]
        },
      },
      contact: {
        desc: 'how to reach me',
        run: () => FILES['contact.txt']().map((t) => out(t)),
      },
      qubit: {
        desc: 'measure a qubit in |+⟩',
        run: () => {
          const r = Math.random() < 0.5 ? 0 : 1
          return [out('H|0⟩ = (|0⟩ + |1⟩)/√2  → measuring…', 'dim'), out(`collapsed to |${r}⟩`, 'info')]
        },
      },
      uptime: {
        desc: 'system uptime',
        run: () => [out('up since the first line of code, written at age 14 · load average: 0.42 0.38 0.31')],
      },
      uname: {
        desc: 'system information',
        run: () => [out('CDOS 2026.12 critical-systems x86_64 GNU/Linux (FEUP build)')],
      },
      date: {
        desc: 'current time in Porto',
        run: () => [
          out(
            new Intl.DateTimeFormat('en-GB', {
              dateStyle: 'full',
              timeStyle: 'medium',
              timeZone: 'Europe/Lisbon',
            }).format(new Date())
          ),
        ],
      },
      echo: {
        desc: 'print arguments',
        run: (args) => [out(args.join(' '))],
      },
      sudo: {
        desc: 'try it',
        run: () => [out(`${PROMPT_USER} is not in the sudoers file. This incident will be reported.`, 'err')],
      },
      clear: {
        desc: 'clear the screen',
        run: () => 'CLEAR',
      },
    }
    return cmds
  }, [navigate])

  // boot sequence
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setLines(BOOT.map(([kind, text]) => ({ kind, text })))
      return undefined
    }
    const timers = BOOT.map(([kind, text], i) =>
      setTimeout(() => setLines((l) => [...l, { kind, text }]), 250 + i * 260)
    )
    return () => timers.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines])

  const run = (raw) => {
    const trimmed = raw.trim()
    const echo = { kind: 'cmd', text: trimmed }
    if (!trimmed) {
      setLines((l) => [...l, echo])
      return
    }
    setHistory((h) => [...h, trimmed])
    setHIndex(-1)
    const [name, ...args] = trimmed.split(/\s+/)
    const cmd = commands[name.toLowerCase()]
    if (!cmd) {
      setLines((l) => [...l, echo, { kind: 'err', text: `${name}: command not found. try 'help'` }])
      return
    }
    const result = cmd.run(args)
    if (result === 'CLEAR') {
      setLines([])
      return
    }
    setLines((l) => [...l, echo, ...result].slice(-200))
  }

  const complete = () => {
    const parts = input.split(/\s+/)
    if (parts.length === 1) {
      const matches = Object.keys(commands).filter((c) => c.startsWith(parts[0].toLowerCase()))
      if (matches.length === 1) setInput(matches[0] + ' ')
      else if (matches.length > 1) setLines((l) => [...l, { kind: 'dim', text: matches.join('  ') }])
      return
    }
    const last = parts[parts.length - 1]
    const pool = parts[0] === 'projects' ? allProjects.map((p) => p.id) : Object.keys(FILES)
    const matches = pool.filter((f) => f.startsWith(last))
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0]
      setInput(parts.join(' '))
    } else if (matches.length > 1) {
      setLines((l) => [...l, { kind: 'dim', text: matches.join('  ') }])
    }
  }

  const onKeyDown = (e) => {
    e.stopPropagation()
    if (e.key === 'Enter') {
      run(input)
      setInput('')
    } else if (e.key === 'Tab') {
      e.preventDefault()
      complete()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!history.length) return
      const i = hIndex < 0 ? history.length - 1 : Math.max(0, hIndex - 1)
      setHIndex(i)
      setInput(history[i])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (hIndex < 0) return
      const i = hIndex + 1
      if (i >= history.length) {
        setHIndex(-1)
        setInput('')
      } else {
        setHIndex(i)
        setInput(history[i])
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault()
      setLines([])
    }
  }

  const quick = ['help', 'whoami', 'stack', 'projects', 'cat about.txt', 'qubit']

  return (
    <div className="term panel" onClick={() => inputRef.current?.focus({ preventScroll: true })}>
      <div className="term__bar mono">
        <span className="term__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>{PROMPT_USER}@{HOST}: ~</span>
        <span className="term__tty">tty1</span>
      </div>

      <div className="term__screen mono" ref={scrollRef} aria-live="polite">
        {lines.map((l, i) =>
          l.kind === 'cmd' ? (
            <p key={i} className="term__line">
              <Prompt /> {l.text}
            </p>
          ) : (
            <p key={i} className={`term__line term__line--${l.kind}`}>
              {l.kind === 'ok' && <span className="term__ok">[  OK  ] </span>}
              {l.text}
            </p>
          )
        )}
        <label className="term__input-row">
          <Prompt />
          <input
            ref={inputRef}
            className="term__input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck="false"
            autoComplete="off"
            autoCapitalize="off"
            aria-label="Terminal command"
          />
        </label>
      </div>

      <div className="term__quick">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            className="term__chip mono"
            onClick={(e) => {
              e.stopPropagation()
              run(q)
            }}
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

function Prompt() {
  return (
    <span className="term__prompt">
      <span className="term__user">{PROMPT_USER}@{HOST}</span>
      <span className="term__path">:~$</span>
    </span>
  )
}

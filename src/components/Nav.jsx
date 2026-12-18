import { useEffect, useMemo, useRef } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { profile } from '../data.js'
import { gearPath } from '../lib/gear.js'
import ThemeToggle from './ThemeToggle.jsx'
import Clock from './Clock.jsx'
import './Nav.css'

const pages = [
  { to: '/', label: 'home', end: true, key: 'h' },
  { to: '/projects', label: 'projects', key: 'p' },
  { to: '/cv', label: 'cv', key: 'c' },
]

export default function Nav() {
  const gearRef = useRef(null)
  const gearSmallRef = useRef(null)
  const barRef = useRef(null)
  const d1 = useMemo(() => gearPath(12, 2, { holes: false }), [])
  const d2 = useMemo(() => gearPath(8, 2, { holes: false }), [])

  // Logo gears and progress bar are driven by scroll position
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? y / max : 0
      const a = y * 0.4
      gearRef.current?.setAttribute('transform', `translate(16 20) rotate(${a})`)
      gearSmallRef.current?.setAttribute('transform', `translate(31.32 7.14) rotate(${-a * 1.5 + 102.5})`)
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <header className="nav">
      <div className="container nav__top mono">
        <span className="nav__status">
          <i className="led" /> SYS NOMINAL
        </span>
        <span className="nav__top-right">
          <Clock />
          <ThemeToggle />
        </span>
      </div>

      <div className="container nav__row">
        <Link className="nav__brand" to="/" aria-label="Go to homepage">
          <svg className="nav__logo" viewBox="0 -4 44 40" aria-hidden="true">
            <path ref={gearRef} d={d1} fillRule="evenodd" transform="translate(16 20)" />
            <path ref={gearSmallRef} d={d2} fillRule="evenodd" transform="translate(31.32 7.14) rotate(102.5)" className="nav__logo-small" />
            <circle cx="16" cy="20" r="3" className="nav__logo-hub" />
          </svg>
          <span className="nav__brand-text">
            <span className="nav__brand-name">{profile.name}</span>
            <span className="nav__brand-role mono">
              {profile.role} // {profile.focus}
            </span>
          </span>
        </Link>

        <nav className="nav__pages" aria-label="Main navigation">
          {pages.map((p) => (
            <NavLink
              key={p.to}
              to={p.to}
              end={p.end}
              className={({ isActive }) => 'nav__link mono' + (isActive ? ' nav__link--active' : '')}
            >
              <span className="nav__link-dot" aria-hidden="true" />
              ./{p.label}
              <span className="key-hint">{p.key}</span>
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="nav__progress" aria-hidden="true">
        <span ref={barRef} />
      </div>
    </header>
  )
}

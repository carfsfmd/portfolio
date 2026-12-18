import { Link } from 'react-router-dom'
import { profile, currently, projects } from '../data.js'
import GearTrain from '../components/GearTrain.jsx'
import SystemBoard from '../components/SystemBoard.jsx'
import Terminal from '../components/Terminal.jsx'
import BlochSphere from '../components/BlochSphere.jsx'
import './Home.css'

const SPECS = [
  { k: 'Based in', v: profile.location, code: 'LOC' },
  { k: 'Specialism', v: profile.focus, code: 'SPC' },
  { k: 'Education', v: 'FEUP / 2027', code: 'EDU' },
]

export default function Home() {
  const featured = projects.slice(0, 4)

  return (
    <>
      <section className="hero">
        <div className="hero__text">
          <p className="hero__eyebrow mono">
            <i className="led" />
            <span>SYS://{profile.focus.toLowerCase().replace(/\s+/g, '-')}</span>
            <span className="hero__eyebrow-sep">│</span>
            <span>{profile.role.toUpperCase()}</span>
          </p>

          <h1 className="hero__title">{profile.name}</h1>

          <p className="hero__intro">
            I design dependable software for healthcare and other demanding
            environments, where clarity and reliability directly affect people.
          </p>

          <div className="hero__actions">
            <Link className="btn btn--primary magnetic" to="/projects">
              ▸ explore projects
            </Link>
            <Link className="btn magnetic" to="/cv">
              view experience
            </Link>
          </div>

          <dl className="hero__specs panel">
            {SPECS.map((s) => (
              <div key={s.k}>
                <dt className="mono">
                  <span>{s.code}</span> {s.k}
                </dt>
                <dd>{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="hero__machine">
          <GearTrain />
        </div>
      </section>

      <section className="home-section reveal" aria-labelledby="board-h">
        <h2 id="board-h" className="section-heading" data-index="01">
          System architecture
        </h2>
        <SystemBoard />
      </section>

      <section className="home-section reveal" aria-labelledby="shell-h">
        <h2 id="shell-h" className="section-heading" data-index="02">
          Shell &amp; running processes
        </h2>
        <div className="home-shell">
          <Terminal />
          <div className="procs panel spot">
            <div className="procs__head mono">
              <span>PID</span>
              <span>PROCESS</span>
              <span>CPU</span>
            </div>
            <ul>
              {currently.map((line, i) => (
                <li key={i} className="procs__row" style={{ '--load': `${62 + i * 21}%`, '--delay': `${i * -1.3}s` }}>
                  <span className="procs__pid mono">{String(1024 + i * 7)}</span>
                  <span className="procs__name">{line}</span>
                  <span className="procs__cpu" aria-hidden="true">
                    <span />
                  </span>
                </li>
              ))}
            </ul>
            <p className="procs__foot mono">
              <i className="led" /> {currently.length} active · 0 zombie · 0 faults
            </p>
          </div>
        </div>
      </section>

      <section className="home-section reveal" id="quantum" aria-labelledby="q-h">
        <h2 id="q-h" className="section-heading" data-index="03">
          Quantum module
        </h2>
        <BlochSphere />
      </section>

      <section className="home-section reveal" aria-labelledby="work-h">
        <h2 id="work-h" className="section-heading" data-index="04">
          Selected work
        </h2>
        <ul className="work">
          {featured.map((p, i) => (
            <li key={p.id}>
              <Link className="work__card panel spot tilt" to="/projects" data-tilt="7">
                <span className="work__screws" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="work__top mono">
                  <span>MOD-{String(i + 1).padStart(2, '0')}</span>
                  <span>{p.period}</span>
                </span>
                <span className="work__title">{p.title}</span>
                <span className="work__org mono">{p.org}</span>
                <span className="work__summary">{p.summary}</span>
                <span className="work__stack">
                  {p.stack.slice(0, 3).map((s) => (
                    <span key={s} className="mono">
                      {s}
                    </span>
                  ))}
                  {p.stack.length > 3 && <span className="mono">+{p.stack.length - 3}</span>}
                </span>
                <span className="work__go mono" aria-hidden="true">
                  open ↗
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

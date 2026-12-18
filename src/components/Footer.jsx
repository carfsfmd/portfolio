import { profile } from '../data.js'
import './Footer.css'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="footer container">
      <div className="footer__row">
        <div className="footer__links">
          <a className="bracket magnetic" href={`mailto:${profile.email}`}>
            contact
            <span className="key-hint">e</span>
          </a>
          <a className="bracket magnetic" href={profile.github} target="_blank" rel="noreferrer">
            github
            <span className="key-hint">g</span>
          </a>
          <a className="bracket magnetic" href={profile.linkedin} target="_blank" rel="noreferrer">
            linkedin
            <span className="key-hint">l</span>
          </a>
        </div>
        <p className="footer__sig mono" aria-hidden="true">
          checksum <span>0x{(year * 2654435761 >>> 0).toString(16).toUpperCase()}</span> · build ok
        </p>
      </div>
      <p className="footer__copy mono">
        © {year} {profile.name} <span className="footer__eof">— EOF</span>
      </p>
    </footer>
  )
}

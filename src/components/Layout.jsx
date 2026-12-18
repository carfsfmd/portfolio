import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Nav from './Nav.jsx'
import Footer from './Footer.jsx'
import CircuitField from './CircuitField.jsx'
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts.js'
import useInteractions from '../hooks/useInteractions.js'

export default function Layout() {
  useKeyboardShortcuts()
  const { pathname, hash } = useLocation()
  useInteractions(pathname)

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return (
    <div className="page">
      <CircuitField />
      <Nav />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

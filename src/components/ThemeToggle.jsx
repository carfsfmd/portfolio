import { useEffect, useState } from 'react'
import './ThemeToggle.css'

// Dark ("control room") is the default; light is the "blueprint" variant.
function getInitialTheme() {
  try {
    const stored = window.localStorage.getItem('theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // storage unavailable
  }
  return 'dark'
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      window.localStorage.setItem('theme', theme)
    } catch {
      // storage unavailable - theme still applies for this session
    }
  }, [theme])

  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      className="theme-toggle"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
      aria-pressed={theme === 'dark'}
      title={`Switch to ${next} mode`}
    >
      <span className="theme-toggle__track" data-theme={theme} aria-hidden="true">
        <span className="theme-toggle__knob" />
      </span>
      <span className="mono">{theme === 'dark' ? 'NIGHT_OPS' : 'BLUEPRINT'}</span>
    </button>
  )
}

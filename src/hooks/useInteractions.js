import { useEffect } from 'react'

/*
  One delegated pointer listener drives three cursor effects:
   - .spot      -> --mx / --my (spotlight position inside the element)
   - .tilt      -> --rx / --ry (3D tilt toward the cursor)
   - .magnetic  -> --tx / --ty (element leans toward the cursor)
  Plus an IntersectionObserver that adds .is-visible to .reveal elements.
*/
export default function useInteractions(dep) {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const active = { spot: null, tilt: null, magnetic: null }

    const reset = (kind, el) => {
      if (!el) return
      if (kind === 'tilt') {
        el.style.setProperty('--rx', '0deg')
        el.style.setProperty('--ry', '0deg')
        el.classList.remove('is-tilting')
      } else if (kind === 'magnetic') {
        el.style.setProperty('--tx', '0px')
        el.style.setProperty('--ty', '0px')
      } else if (kind === 'spot') {
        el.style.setProperty('--mx', '-999px')
        el.style.setProperty('--my', '-999px')
      }
    }

    const onMove = (e) => {
      if (e.pointerType === 'touch') return
      const target = e.target instanceof Element ? e.target : null

      for (const kind of ['spot', 'tilt', 'magnetic']) {
        const el = target?.closest(`.${kind}`) || null
        if (active[kind] !== el) {
          reset(kind, active[kind])
          active[kind] = el
        }
        if (!el) continue
        const r = el.getBoundingClientRect()
        const x = e.clientX - r.left
        const y = e.clientY - r.top

        if (kind === 'spot') {
          el.style.setProperty('--mx', `${x}px`)
          el.style.setProperty('--my', `${y}px`)
        } else if (reduce) {
          continue
        } else if (kind === 'tilt') {
          const max = Number(el.dataset.tilt || 6)
          const px = x / r.width - 0.5
          const py = y / r.height - 0.5
          el.classList.add('is-tilting')
          el.style.setProperty('--rx', `${(-py * max).toFixed(2)}deg`)
          el.style.setProperty('--ry', `${(px * max).toFixed(2)}deg`)
        } else if (kind === 'magnetic') {
          el.style.setProperty('--tx', `${((x - r.width / 2) * 0.25).toFixed(1)}px`)
          el.style.setProperty('--ty', `${((y - r.height / 2) * 0.35).toFixed(1)}px`)
        }
      }
    }

    const onLeave = () => {
      for (const kind of Object.keys(active)) {
        reset(kind, active[kind])
        active[kind] = null
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)

    // Reveal on scroll
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    )
    // Wait a frame so the new route's DOM is in place
    const raf = requestAnimationFrame(() => {
      document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => io.observe(el))
    })

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [dep])
}

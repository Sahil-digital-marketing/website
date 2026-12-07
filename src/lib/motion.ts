import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger, SplitText)

export const easeOut = 'expo.out'
const headerOffset = -96

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('motion-paused')
}

/* Lenis drives the scroll; GSAP's ticker drives Lenis so ScrollTrigger and
   the smooth scroll stay in the same frame. Anchor links keep working. */
export function startSmoothScroll() {
  let lenis: Lenis | null = null
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const tick = (time: number) => lenis?.raf(time * 1000)
  function stop() {
    if (!lenis) return
    gsap.ticker.remove(tick)
    lenis.destroy()
    lenis = null
    document.documentElement.classList.remove('has-smooth-scroll')
  }
  function sync() {
    if (prefersReducedMotion()) { stop(); return }
    if (lenis) return
    lenis = new Lenis({ lerp: 0.11, anchors: { offset: headerOffset } })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    document.documentElement.classList.add('has-smooth-scroll')
  }
  sync()
  window.addEventListener('sahil-motion-change', sync)
  media.addEventListener('change', sync)
  return () => {
    stop()
    window.removeEventListener('sahil-motion-change', sync)
    media.removeEventListener('change', sync)
  }
}

export { gsap, ScrollTrigger, SplitText }

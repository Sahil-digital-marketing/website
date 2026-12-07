'use client'

import { useEffect, useRef, useState } from 'react'

type Point = {
  x: number
  y: number
  z: number
  span: number
  color: string
}

function unpackPoints(bytes: Uint8Array): Point[] {
  // Five-byte x/y/light samples from the eagle in the supplied HTML reference.
  if (bytes.length % 5 !== 0) throw new Error('Invalid eagle artwork')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const ink = Array.from({ length: 256 }, (_, light) =>
    `rgb(${Math.round(20 + .55 * light)} ${Math.round(94 + .6 * light)} ${Math.round(185 + .27 * light)})`)

  return Array.from({ length: bytes.length / 5 }, (_, index) => {
    const offset = index * 5
    const sx = view.getUint16(offset, true)
    const sy = view.getUint16(offset + 2, true)
    const light = view.getUint8(offset + 4)
    const x = (sx - 836) / 525
    const y = (sy - 459) / 525
    const wing = sy < 615 && Math.abs(x) > .36 && (sx < 774 || sx > 1140 || sy < 370)
    const span = wing ? Math.max(0, Math.abs(x) - .35) : 0
    const body = Math.exp(-((x - .03) ** 2 / .19 + (y - .15) ** 2 / .2))
    const depth = .42 * body + .12 * Math.sin(x * 2.3) + .11 * light / 255
    const thickness = (.06 + .18 * body) * Math.sin(index * 2.39996)
    const face = ((sx - 955) / 153) ** 2 + ((sy - 487) / 87) ** 2 < 1 && light > 60
    const bill = sx > 1020 && sx < 1137 && sy > 509 && sy < 605 && (sx > 1081 || sy > 525) && light > 67
    const iris = ((sx - 1038) / 11) ** 2 + ((sy - 504) / 10) ** 2
    let color = ink[light]
    if (face) color = `hsl(212 33% ${48 + light * .19}%)`
    if (bill) color = `hsl(41 95% ${41 + light * .12}%)`
    if (iris < 1) color = iris < .18 ? '#132238' : '#38ffdf'
    return { x, y, z: depth + thickness, span, color }
  })
}

export function ParticleEagle() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !context) return

    const controller = new AbortController()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let points: Point[] = []
    let visible = true
    let frame = 0
    let previous = -100
    let disposed = false
    let painted = false

    function paint(now: number) {
      if (!canvas || !context || !points.length) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.round(width * ratio)
      const pixelHeight = Math.round(height * ratio)
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)

      const mobile = width <= 700
      const centerX = width * (mobile ? .78 : .72)
      const centerY = height * (mobile ? .24 : .49)
      const scale = mobile
        ? Math.min(width * .27, height * .15)
        : Math.min((width - centerX - width * .035) / 1.78, height * .26)
      const bodyFloat = reducedMotion.matches ? 0 : Math.sin(now * .00075) * scale * .055

      for (const point of points) {
        const phase = now * .004 - point.span * .55
        const stroke = reducedMotion.matches ? 0 : .42 * Math.sin(phase)
        const wingY = point.y - point.span * Math.sin(stroke)
        const wingX = point.x - Math.sign(point.x) * point.span * (1 - Math.cos(stroke))
        const perspective = 8 / (8 - point.z - point.span * .13 * stroke)
        const dot = Math.min(Math.max(1, scale * .01) * perspective, scale * .015)
        context.fillStyle = point.color
        context.fillRect(centerX + wingX * scale * perspective, centerY + bodyFloat + wingY * scale * perspective, dot, dot)
      }
      if (!painted) {
        painted = true
        setReady(true)
      }
    }

    function animate(now: number) {
      if (now - previous >= 1000 / (canvas && canvas.clientWidth <= 700 ? 18 : 30)) {
        paint(now)
        previous = now
      }
      frame = requestAnimationFrame(animate)
    }

    function sync() {
      cancelAnimationFrame(frame)
      if (!visible || document.hidden || !points.length) return
      paint(performance.now())
      if (!reducedMotion.matches) frame = requestAnimationFrame(animate)
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    const resize = new ResizeObserver(sync)
    intersection.observe(canvas)
    resize.observe(canvas)
    reducedMotion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)

    fetch('/media/eagle-points.bin', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Eagle artwork unavailable')
        return response.arrayBuffer()
      })
      .then(buffer => {
        if (disposed) return
        points = unpackPoints(new Uint8Array(buffer))
        sync()
      })
      .catch(() => { /* The matching still artwork remains visible. */ })

    return () => {
      disposed = true
      controller.abort()
      cancelAnimationFrame(frame)
      intersection.disconnect()
      resize.disconnect()
      reducedMotion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return <div className={`particle-eagle${ready ? ' is-ready' : ''}`} aria-hidden="true">
    <img className="particle-eagle-still" src="/media/eagle-particles-still.webp" width="1600" height="900" alt="" />
    <canvas ref={canvasRef} />
  </div>
}

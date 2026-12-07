'use client'

import { animate } from 'framer-motion/dom/mini'
import { useEffect, useRef } from 'react'

const pose = (x, y, angle = 0, scale = 1) =>
  `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg) scale(${scale})`

const rest = pose(0, 0)
const dragStartTime = 3.2
const dragEndTime = dragStartTime + 3
const settleTime = dragEndTime + .58

function playbackTime(seconds) {
  if (seconds <= dragStartTime) return seconds * 1.6
  const floatTime = dragStartTime * 1.6 + Math.min(seconds - dragStartTime, dragEndTime - dragStartTime)
  return floatTime + Math.max(0, seconds - dragEndTime) * 1.8
}

const duration = playbackTime(settleTime)

export default function AirLogo() {
  const logo = useRef(null)
  const a = useRef(null)
  const i = useRef(null)
  const dot = useRef(null)
  const r = useRef(null)
  const crosswind = useRef(null)
  const updraft = useRef(null)
  const controls = useRef([])
  const timers = useRef([])
  const drag = useRef(null)
  const suppressClick = useRef(false)
  const floating = useRef(false)

  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    controls.current.forEach(animation => animation.cancel())
  }, [])

  function releaseDrag() {
    const active = drag.current
    if (!active) return
    if (active.target.hasPointerCapture(active.pointer)) {
      active.target.releasePointerCapture(active.pointer)
    }
    drag.current = null
  }

  function play() {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    timers.current.forEach(clearTimeout)
    controls.current.forEach(animation => animation.cancel())
    releaseDrag()
    const glyphs = [a.current, i.current, dot.current, r.current]
    for (const glyph of glyphs) glyph.style.translate = ''
    floating.current = false
    logo.current.removeAttribute('data-floating')

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timers.current = []
      controls.current = [animate(logo.current, { opacity: [1, .65, 1] }, { duration: .2 })]
      return
    }

    const { left, right, top, height } = logo.current.getBoundingClientRect()
    const rFlight = window.innerWidth - r.current.getBoundingClientRect().left + 30
    const dotFlight = window.innerWidth - dot.current.getBoundingClientRect().left + 16
    const topOfScreen = 5 - dot.current.getBoundingClientRect().top
    const windBase = top + height + 18

    crosswind.current.style.top = top + height * .58 + 'px'
    updraft.current.style.left = (left + right) / 2 - 20 + 'px'
    updraft.current.style.top = windBase - 110 + 'px'

    const time = (...seconds) => seconds.map(value => playbackTime(value) / duration)
    const flightEase = ['easeIn', 'easeIn', 'easeOut', 'easeInOut', 'easeOut', 'easeInOut',
      'easeOut', 'easeInOut', 'easeInOut', 'easeOut']
    const floatLetter = (glyph, x, y) => animate(glyph, {
      transform: [rest, pose(3, 0, 3), rest, rest, pose(x, y, -5), pose(x * .55, y + 8, 4),
        pose(x, y + 2, -3), rest],
    }, {
      duration, times: time(0, .85, 2.1, 3.05, 3.65, 4.8, dragEndTime, settleTime), ease: 'easeInOut',
    })

    controls.current = [
      animate(crosswind.current, {
        transform: [pose(left - 220, 0, 0, .8), pose(left - 37, -2), pose(window.innerWidth + 50, -8, 0, 1.12)],
        opacity: [0, .65, 0],
      }, { duration: playbackTime(1.55), times: [0, .59, 1], ease: ['easeOut', 'easeIn'] }),
      animate(r.current, {
        transform: [rest, rest, pose(26, -4, 7), pose(rFlight, -15, 26), pose(rFlight, -15, 26),
          pose(-6, 1, -11), rest, pose(18, -34, 10), pose(13, -26, 3),
          pose(17, -32, 6), rest],
      }, {
        duration, times: time(0, .55, .89, 1.27, 1.41, 1.92, 2.12, 3.8, 4.75, dragEndTime, settleTime),
        ease: flightEase,
      }),
      animate(dot.current, {
        transform: [rest, rest, pose(20, -11, 0, .87), pose(dotFlight, -30, 0, .72), pose(dotFlight, -30, 0, .72),
          pose(-4, 4, 0, 1.12), rest, pose(6, topOfScreen, 0, 1.08), pose(1, topOfScreen + 7),
          pose(-3, topOfScreen + 2), rest],
      }, {
        duration, times: time(0, .51, .77, 1.18, 1.37, 1.82, 2.12, 3.55, 4.75, dragEndTime, settleTime),
        ease: flightEase,
      }),
      animate(updraft.current, {
        transform: [pose(0, 50), pose(-4, 27), pose(3, -windBase + 100), pose(8, -windBase + 90)],
        opacity: [0, .6, .42, 0],
      }, { delay: playbackTime(3.12), duration: playbackTime(6.24) - playbackTime(3.12), times: [0, .18, .63, 1], ease: ['easeIn', 'easeIn', 'easeOut'] }),
      floatLetter(a.current, -10, -29),
      floatLetter(i.current, 6, -42),
    ]

    timers.current = [
      setTimeout(() => {
        floating.current = true
        logo.current.setAttribute('data-floating', '')
      }, playbackTime(dragStartTime) * 1000),
      setTimeout(() => {
        floating.current = false
        releaseDrag()
        suppressClick.current = false
        logo.current.removeAttribute('data-floating')
        for (const glyph of glyphs) {
          if (glyph.style.translate) {
            controls.current.push(animate(glyph, { translate: [glyph.style.translate, '0px 0px'] },
              { duration: duration - playbackTime(dragEndTime), ease: 'easeOut' }))
          }
        }
      }, playbackTime(dragEndTime) * 1000),
    ]
  }

  function grab(event) {
    if (!floating.current || drag.current || event.button !== 0) return
    event.preventDefault()
    const target = event.currentTarget
    const [x = 0, y = 0] = target.style.translate.split(' ').map(value => parseFloat(value) || 0)
    drag.current = { target, pointer: event.pointerId, x: event.clientX - x, y: event.clientY - y }
    suppressClick.current = true
    target.setPointerCapture(event.pointerId)
  }

  function move(event) {
    const active = drag.current
    if (!active || active.pointer !== event.pointerId) return
    active.target.style.translate = `${event.clientX - active.x}px ${event.clientY - active.y}px`
  }

  function drop(event) {
    if (!drag.current || drag.current.pointer !== event.pointerId) return
    releaseDrag()
    timers.current.push(setTimeout(() => { suppressClick.current = false }, 0))
  }

  const dragEvents = { onPointerDown: grab, onPointerMove: move, onPointerUp: drop, onPointerCancel: drop }

  return (
    <div className="air-logo">
      <button ref={logo} type="button" className="air-brand" aria-label="Air logo. Replay wind animation" onClick={play}>
        <span ref={a} className="air-logo-glyph" aria-hidden="true" {...dragEvents}>A</span>
        <span className="air-logo-i-slot" aria-hidden="true">
          <span ref={i} className="air-logo-glyph" {...dragEvents}>ı</span>
          <span ref={dot} className="air-logo-glyph air-logo-dot" {...dragEvents}></span>
        </span>
        <span ref={r} className="air-logo-glyph" aria-hidden="true" {...dragEvents}>r</span>
      </button>
      <div className="air-logo-effects" aria-hidden="true">
        <div ref={crosswind} className="air-logo-crosswind"><i></i><i></i></div>
        <div ref={updraft} className="air-logo-updraft"><i></i><i></i></div>
      </div>
    </div>
  )
}

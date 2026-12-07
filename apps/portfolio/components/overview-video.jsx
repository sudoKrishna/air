'use client'

import { useRef } from 'react'

export default function OverviewVideo({ src }) {
  const video = useRef(null)

  async function openFullscreen() {
    const player = video.current
    if (player.requestFullscreen) {
      try {
        await player.requestFullscreen()
        return
      } catch {
        // Safari can still provide video fullscreen if the standard API fails.
      }
    }
    player.webkitEnterFullscreen?.()
  }

  return (
    <>
      <video ref={video} aria-label="Air overview video" src={src} autoPlay muted loop playsInline />
      <button className="air-video-fullscreen" type="button" aria-label="Enter fullscreen" onClick={openFullscreen}>
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4" />
        </svg>
      </button>
    </>
  )
}

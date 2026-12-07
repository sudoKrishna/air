(() => {
  const hero = document.querySelector('.hero')
  const layers = hero.querySelector('.hero-clouds')
  const [clouds, twinkle] = layers.querySelectorAll('canvas')
  const twinkleContext = twinkle.getContext('2d')
  const context = clouds.getContext('2d')
  if (!context || !twinkleContext) return

  // Sample a small noise grid at several scales to draw soft cloud shapes.
  const gridSize = 64
  let seed = 4021
  const grid = Float32Array.from({ length: gridSize ** 2 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  })
  const sample = (x, y) => {
    const column = Math.floor(x)
    const row = Math.floor(y)
    const dx = x - column
    const dy = y - row
    const sx = dx * dx * (3 - 2 * dx)
    const sy = dy * dy * (3 - 2 * dy)
    const at = (i, j) => grid[(j & 63) * gridSize + (i & 63)]
    const top = at(column, row) * (1 - sx) + at(column + 1, row) * sx
    const bottom = at(column, row + 1) * (1 - sx) + at(column + 1, row + 1) * sx
    return top * (1 - sy) + bottom * sy
  }
  const noise = (x, y) =>
    sample(x, y) * .56 +
    sample(x * 2.1, y * 2.1) * .26 +
    sample(x * 4.3, y * 4.3) * .12 +
    sample(x * 8.1, y * 8.1) * .06

  // Ordered dithering gives the cloud edges a repeating checkerboard.
  const thresholds = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ]
  const palette = [
    [12, 6, 3],
    [29, 4, 3],
    [61, 3, 3],
    [101, 5, 3],
    [150, 8, 4],
    [204, 19, 6],
    [232, 80, 22],
  ]
  const image = context.createImageData(clouds.width, clouds.height)
  const glints = twinkleContext.createImageData(twinkle.width, twinkle.height)
  for (let y = 0; y < clouds.height; y++) {
    for (let x = 0; x < clouds.width; x++) {
      const u = x / 33.8
      const v = y / 33.8
      const warpX = noise(u * .48 + 12, v * .48 + 9) * 6
      const warpY = noise(u * .48 + 31, v * .48 + 22) * 5
      const density = noise(u + warpX, v + warpY)
      const ember = Math.max(0, (density - .31) * 2.55) ** 1.4
      const threshold = (thresholds[y % 4][x % 4] + .5) / 16
      const brightest = threshold < .125 ? 6 : 5
      const level = Math.min(brightest, Math.floor(ember * 6 + threshold))
      const [red, green, blue] = palette[level]
      const index = (y * clouds.width + x) * 4
      image.data[index] = red
      image.data[index + 1] = green
      image.data[index + 2] = blue
      image.data[index + 3] = 255
      if (level === 6 && sample(x * .71, y * .71) > .68) {
        glints.data.set([255, 157, 66, 210], index)
      }
    }
  }
  context.putImageData(image, 0, 0)
  twinkleContext.putImageData(glints, 0, 0)

  const workFog = [...document.querySelectorAll('canvas[data-fog]')]
  for (const [index, tile] of workFog.entries()) {
    const ctx = tile.getContext('2d')
    if (!ctx) continue
    const tone = tile.dataset.fog.split(' ').map(Number)
    const texture = ctx.createImageData(tile.width, tile.height)
    for (let y = 0; y < tile.height; y++) {
      for (let x = 0; x < tile.width; x++) {
        const density = noise(x / 8.3 + index * 8, y / 10 + x / 18.3)
        const dither = thresholds[y % 4][x % 4] / 16
        const light = Math.max(0, Math.floor((density - .31) * 12 + dither)) / 7
        const pixel = (y * tile.width + x) * 4
        texture.data[pixel] = 10 + tone[0] * light
        texture.data[pixel + 1] = 7 + tone[1] * light
        texture.data[pixel + 2] = 6 + tone[2] * light
        texture.data[pixel + 3] = 255

      }
    }
    ctx.putImageData(texture, 0, 0)

  }

  const motion = window.Motion
  if (!motion?.animate) return
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let fogLoops = []

  function configureWorkFog() {
    fogLoops.forEach(loop => loop.cancel())
    fogLoops = reducedMotion.matches ? [] : workFog.map((tile, index) => motion.animate(tile, {
      transform: [
        'translate(-5%, 3%) scale(1.24)',
        'translate(5%, -5%) scale(1.35)',
        'translate(2%, 5%) scale(1.28)',
        'translate(-5%, 3%) scale(1.24)',
      ],
      filter: ['brightness(.85)', 'brightness(1.14)', 'brightness(.96)', 'brightness(.85)'],
    }, { duration: 5 + index * .7, ease: 'easeInOut', repeat: Infinity }))

  }

  reducedMotion.addEventListener('change', configureWorkFog)
  configureWorkFog()

  const role = hero.querySelector('.role')
  const roles = ['Design Engineer', 'Software Engineer', 'Batman', 'Co-founder', 'AI Engineer']
  let currentRole = 0
  let roleSlide
  let drift
  let flicker

  window.setInterval(() => {
    if (reducedMotion.matches || roleSlide) return
    currentRole = (currentRole + 1) % roles.length
    const outgoing = role.firstElementChild
    const incoming = document.createElement('span')
    incoming.className = 'incoming'
    incoming.textContent = roles[currentRole]
    incoming.setAttribute('aria-hidden', 'true')
    role.append(incoming)

    const transition = { duration: .48, ease: 'easeInOut' }
    motion.animate(outgoing, { transform: ['translateY(0%)', 'translateY(100%)'] }, transition)
    roleSlide = motion.animate(incoming, { transform: ['translateY(-100%)', 'translateY(0%)'] }, transition)
    roleSlide.then(() => {
      outgoing.remove()
      incoming.classList.remove('incoming')
      incoming.removeAttribute('aria-hidden')
      roleSlide.cancel()
      roleSlide = undefined
    })
  }, 3000)

  function playDrift() {
    if (reducedMotion.matches) return
    if (drift) {
      drift.play()
      flicker.play()
      return
    }
    drift = motion.animate(layers, {
      transform: [
        'translate3d(-3%, -2%, 0) scale(1.14)',
        'translate3d(3%, 2%, 0) scale(1.23)',
        'translate3d(1%, -3%, 0) scale(1.16)',
        'translate3d(-3%, -2%, 0) scale(1.14)',
      ],
      filter: ['brightness(1)', 'brightness(1.26)', 'brightness(1.08)', 'brightness(1)'],
    }, { duration: 8, ease: 'linear', repeat: Infinity })
    flicker = motion.animate(twinkle, { opacity: [.3, .92, .25, .58, .3] }, {
      duration: 2.4, ease: 'easeInOut', repeat: Infinity,
    })
  }

  hero.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') playDrift()
  })
  hero.addEventListener('pointerleave', () => {
    drift?.pause()
    flicker?.pause()
  })
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      drift?.cancel()
      flicker?.cancel()
      drift = undefined
      flicker = undefined
    } else if (hero.matches(':hover')) {
      playDrift()
    }
  })
})()

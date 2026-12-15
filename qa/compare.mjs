import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const game = new URL('../dist/Zaporizhzhia.html', import.meta.url)
const dir = new URL('../dist/comparison/', import.meta.url)
const cameras = JSON.parse(await readFile(new URL('cameras.json', import.meta.url), 'utf8'))
const sha256 = createHash('sha256').update(await readFile(game)).digest('hex')
const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
const records = []
const review = [
  '# Camera review',
  '',
  'Each row pairs a local browser capture with a historical reference. The game runs offline. Opening a source link visits the original publisher.',
  '',
  'These are approximate compositions. Poses use metres east and south, yaw and pitch in radians, and vertical field of view in degrees. The player is stationary at walking eye height. The photos vary in season and date.',
  '',
  '| Game frame | Reference | What to inspect |',
  '| --- | --- | --- |',
]
try {
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)) })
  await page.goto(game.href + '?qa&reference', { waitUntil: 'load' })
  await page.waitForFunction(() => window.sim?.stats.frames > 2)
  const destinations = await page.evaluate(() => sim.city.places.map(p => p.id))
  assert.deepEqual(cameras.map(c => c.id).sort(), destinations.sort(), 'Every destination needs a camera')
  for (const c of cameras) {
    const { id, width, height } = c
    assert.match(id, /^[a-z0-9-]+$/)
    await page.setViewportSize({ width, height })
    const frame = await page.evaluate(({ id, x, z, yaw, pitch, fov }) => {
      const { player, cam, sky, world, stats, city, jump, resize } = sim
      // Reset player motion and update streaming before moving to a reference angle.
      // A fixed lens and lighting isolate changes to the place between revisions.
      sky.hour = 9.5
      sky.weather = 'Clear'
      sky.quality = 1
      sky.set()
      jump(city.places.find(p => p.id === id))
      document.body.classList.add('clean')
      Object.assign(player, { x, z, yaw, pitch, y: world.ground(x, z) })
      cam.fov = fov
      resize()
      return stats.frames
    }, c)
    // The first frame after a jump may still contain placeholders from a distant cell.
    await page.waitForFunction(f => sim.stats.frames > f + 5 && !sim.district.queue.length, frame, { timeout: 60000 })
    // Leave one frame per reflection probe after the queue drains, plus the final draw.
    await page.waitForFunction(n => sim.stats.frames >= n + 4, await page.evaluate(() => sim.stats.frames))
    const result = await page.evaluate(id => {
      const { player: p, cam, city, renderer } = sim
      const free = p.free(p.x, p.z)
      return { name: city.places.find(place => place.id === id).name, free,
        live: [p.x, p.z, p.yaw, p.pitch, cam.fov, cam.position.y],
        contextLost: renderer.getContext().isContextLost() }
    }, id)
    if (!result.free || result.contextLost) errors.push(id + ' has obstructed camera or lost WebGL context')
    if ([c.x, c.z, c.yaw, c.pitch, c.fov].some((n, i) => Math.abs(result.live[i] - n) > 1e-4))
      errors.push(id + ' camera drifted')
    await page.screenshot({ path: fileURLToPath(new URL(id + '.png', dir)) })
    records.push({ ...c, ...result })
    review.push('| [' + result.name + '](' + id + '.png) | [' + c.credit + '](' + c.source + ') | ' + c.check + ' |')
    console.log(id, width + 'x' + height, result.free ? 'clear' : 'obstructed')
  }
  review.push('', 'See [the image register and research notes](../project/RESEARCH.md) and [capture metadata](poses.json).')
  await writeFile(new URL('README.md', dir), review.join('\n') + '\n')
  await writeFile(new URL('poses.json', dir), JSON.stringify({
    sha256, hour: 9.5, weather: 'Clear', quality: 1, records, errors,
  }, null, 2) + '\n')
  assert.deepEqual(errors, [])
} finally {
  // The temporary profile belongs to this run, including failed captures.
  await browser.close()
}

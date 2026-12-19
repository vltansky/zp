import {CylinderGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, Quaternion, RepeatWrapping, SRGBColorSpace} from 'three'
import type {Cell, World} from './geography.ts'
import type {Batch, Blocker} from './street.ts'

import {dovzhenkoBasin} from './gagarinYardsCourtPlan.ts'
export {dovzhenkoBasin} from './gagarinYardsCourtPlan.ts'

const roundWall = new CylinderGeometry(.5, .5, 1, 56)
const distantWall = new CylinderGeometry(.5, .5, 1, 24)
const stone = [0x75766f, 0x929088, 0x84857c, 0x6f7069]
const rotation = new Quaternion()

function mottledSurface(seed: number, clay: boolean) {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  const smooth = (t: number) => t * t * (3 - 2*t)
  const lerp = (a: number, b: number, t: number) => a + (b-a)*t
  function noise(x: number, z: number, cells: number) {
    const u = x*cells/size, v = z*cells/size
    const a = Math.floor(u), b = Math.floor(v)
    const sample = (i: number, j: number) => {
      const index = (i % cells) + (j % cells)*cells
      let h = Math.imul(index ^ seed, 0x45d9f3b)
      h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
      return ((h ^ (h >>> 16)) >>> 24)/255
    }
    const s = smooth(u-a), t = smooth(v-b)
    return lerp(lerp(sample(a,b),sample(a+1,b),s),lerp(sample(a,b+1),sample(a+1,b+1),s),t)
  }
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const patch = noise(x,z,5)*.52 + noise(x,z,19)*.3 + noise(x,z,57)*.18
    const grit = noise(x,z,size) - .5
    const gray = 136 + 66*patch + 17*grit
    const tint = clay ? [gray + 19, gray + 14 + patch*7, gray - 18] : [gray, gray - 1, gray - 5]
    pixels.set([...tint, 255], (z * size + x) * 4)
  }
  const map = new DataTexture(pixels, size, size)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.repeat.set(clay ? 1 : 2, clay ? 1 : 2)
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new MeshStandardMaterial({map, roughness: .96})
}

// Only visitors to the courtyard allocate these two textures. They stay
// shared so streaming the courtyard again preserves the same weathering.
let materials: {weatheredConcrete: MeshStandardMaterial, packedEarth: MeshStandardMaterial} | undefined

export function addDovzhenkoBasin(
  world: Pick<World, 'height'>, cell: Pick<Cell, 'i' | 'j'>,
  batch: Pick<Batch, 'block' | 'stamp'>, blocks: Blocker[], lod: number,
) {
  const {x, z, radius} = dovzhenkoBasin
  // Both the ring and its collision stay in the center cell. Streaming
  // adjacent courtyard pages must never add a second copy of the obstacle.
  if (cell.i !== Math.floor(x / 128) || cell.j !== Math.floor(z / 128)) return
  const base = world.height(x, z)
  const rim = lod === 2 ? distantWall : roundWall
  const diameter = radius * 2
  const {weatheredConcrete, packedEarth} = materials ??= {
    weatheredConcrete: mottledSurface(145, false),
    packedEarth: mottledSurface(2015, true),
  }

  // The March 2015 view shows an earth-filled bowl under a broad, stepped
  // cap. Its depth and stone courses are estimated from the photo.
  batch.stamp(rim, weatheredConcrete, x, base + .025, z, diameter, .53, diameter, rotation, 0xb6b4aa)
  batch.stamp(rim, weatheredConcrete, x, base + .306, z, diameter - .42, .13, diameter - .42, rotation, 0xc7c5ba)
  batch.stamp(rim, packedEarth, x, base + .378, z, diameter - 2.25, .026, diameter - 2.25, rotation, 0xc5bd99)
  blocks.push([x, z, radius])

  if (lod) return
  for (let course = 0; course < 3; course++) {
    for (let segment = 0; segment < 56; segment++) {
      const angle = (segment + course / 3) * Math.PI / 28
      const px = x + Math.cos(angle) * (radius - .026)
      const pz = z + Math.sin(angle) * (radius - .026)
      const color = stone[(segment * 5 + course * 7) % stone.length]
      batch.block(px, base + .026 + course * .076, pz, .72, .063, .08, color, -angle - Math.PI / 2)
    }
  }
}

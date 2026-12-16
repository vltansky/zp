import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
type Surface = (u: number, y: number) => Point
type Opening = [x: number, y: number, width: number, height: number, radius: number]
type Tint = number | ((x: number, y: number, z: number) => T.Color)

const yellow = 0xe8b51a
const trim = 0x252729
const rubber = 0x161a19
const floorY = .31
const eave = 2.53
const halfLength = 3.36
const sideZ = 1.15
const wheelCenters = [-1.35, 2.17]
// These apertures must stay clear of the arched wheel cutouts or the
// triangulator fills the front wheel with a sheet of bodywork.
export const doorOpenings = [[-2.90, .87], [3.025, .61]] as const

function panel<P extends T.Path>(path: P, x: number, y: number, width: number, height: number, radius: number) {
  const left = x - width / 2, right = x + width / 2
  const low = y - height / 2, high = y + height / 2
  path.moveTo(left + radius, low)
  path.lineTo(right - radius, low)
  path.quadraticCurveTo(right, low, right, low + radius)
  path.lineTo(right, high - radius)
  path.quadraticCurveTo(right, high, right - radius, high)
  path.lineTo(left + radius, high)
  path.quadraticCurveTo(left, high, left, high - radius)
  path.lineTo(left, low + radius)
  path.quadraticCurveTo(left, low, left + radius, low)
  return path
}

function profile(y: number, front: boolean) {
  if (!front) return 3.51 - .02 * Math.abs(y - 1)
  return 3.55 - .1 * Math.max(0, y - .65) / 1.88 - .09 * Math.max(0, .5 - y)
}

// The rubber spans the cut edge while the pane extends under its inner lip.
function windowCut([x, y, width, height, radius]: Opening, inset: number): Opening {
  return [x, y, width - inset, height - inset, radius - inset / 2]
}

function sideSkin(right: boolean, segments: number, openings: Opening[]) {
  const shape = new T.Shape()
  shape.moveTo(-halfLength, floorY)
  for (const axle of wheelCenters) {
    // The cutout shares a wheel center with the moving assembly so turning
    // tires stay behind the steel lip through the full steering range.
    const start = Math.asin((floorY - .43) / .522)
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI - start + (2 * start - Math.PI) * i / segments
      shape.lineTo(axle + .522 * Math.cos(angle), .43 + .522 * Math.sin(angle))
    }
  }
  shape.lineTo(halfLength, floorY)
  shape.lineTo(halfLength, eave)
  shape.lineTo(-halfLength, eave)
  shape.closePath()
  if (right) {
    for (const [x, width] of doorOpenings) {
      shape.holes.push(panel(new T.Path(), x, 1.426, width, 1.932, .033))
    }
  }
  for (const opening of openings) shape.holes.push(panel(new T.Path(), ...windowCut(opening, .042)))
  return shape
}

export function busBody(near: boolean, panes?: T.BufferGeometry[]): T.BufferGeometry {
  const pieces: T.BufferGeometry[] = []
  const clear = near && panes !== undefined
  const lining = 0x484742
  const detail = near ? 7 : 3
  const col = new T.Color()
  const sky = new T.Color(0x66808c)
  const windowBottom = new T.Color(0x263031)
  const windowTop = new T.Color(0x35454d)
  const paint: Tint = (_x, y) => col.setHex(yellow).multiplyScalar(
    .72 + .28 * T.MathUtils.smoothstep(y, .31, 1.12) + .08 * T.MathUtils.smoothstep(y, 2.25, 2.8),
  )

  function add(g: T.BufferGeometry, tint: Tint) {
    g.deleteAttribute('uv')
    const position = g.getAttribute('position')
    const data = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      const color = typeof tint === 'number' ? col.setHex(tint) : tint(position.getX(i), position.getY(i), position.getZ(i))
      color.toArray(data, i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    pieces.push(g)
  }

  function mappedShape(shape: T.Shape, map: Surface, flip = false) {
    const g = new T.ShapeGeometry(shape, detail)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...map(p.getX(i), p.getY(i)))
    const index = g.index!
    if (flip) {
      for (let i = 0; i < index.count; i += 3) {
        const j = index.getX(i)
        index.setX(i, index.getX(i + 2))
        index.setX(i + 2, j)
      }
    }
    g.computeVertexNormals()
    return g
  }

  function face(shape: T.Shape, map: Surface, tint: Tint, flip = false) {
    add(mappedShape(shape, map, flip), tint)
  }

  function sheet(grid: Point[][], tint: Tint, outward: Point) {
    const width = grid[0].length
    const a = new T.Vector3(...grid[0][1])
    const b = new T.Vector3(...grid[0][2 % width]).sub(a)
    const c = new T.Vector3(...grid[1][1]).sub(a)
    const flip = b.cross(c).dot(new T.Vector3(...outward)) * (width === 2 ? -1 : 1) < 0
    const indices: number[] = []
    for (let row = 0; row < grid.length - 1; row++) {
      for (let u = 0; u < width - 1; u++) {
        const i = row * width + u
        indices.push(...(flip ? [i, i + width, i + 1, i + 1, i + width, i + width + 1]
          : [i, i + 1, i + width, i + 1, i + width + 1, i + width]))
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(grid.flat(2), 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g, tint)
  }

  function rectangle(map: Surface, tint: Tint, x: number, y: number, w: number, h: number, radius = .02) {
    const shape = new T.Shape()
    panel(shape, x, y, w, h, Math.min(radius, w / 2, h / 2))
    face(shape, map, tint)
  }

  function box(tint: Tint, at: Point, size: Point) {
    add(new T.BoxGeometry(...size).translate(...at), tint)
  }

  function strut(tint: Tint, from: Point, to: Point, r: number) {
    const start = new T.Vector3(...from), end = new T.Vector3(...to)
    const axis = end.clone().sub(start)
    const center = start.addScaledVector(axis, .5)
    const g = new T.CylinderGeometry(r, r, axis.length(), near ? 8 : 5, 1)
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
    g.applyQuaternion(rotation)
    g.translate(center.x, center.y, center.z)
    add(g, tint)
  }

  function silhouette(map: Surface, x: number, y: number, size: number, tint: number) {
    const shoulders = new T.Shape()
    shoulders.moveTo(x - .19 * size, y - .2 * size)
    shoulders.quadraticCurveTo(x - .18 * size, y - .02 * size, x - .04 * size, y)
    shoulders.lineTo(x + .045 * size, y)
    shoulders.quadraticCurveTo(x + .19 * size, y - .026 * size, x + .18 * size, y - .2 * size)
    shoulders.closePath()
    face(shoulders, map, tint)
    const head = new T.Shape()
    head.absellipse(x, y + .081 * size, .071 * size, .098 * size, 0, Math.PI * 2, false)
    face(head, map, tint)
  }

  function window(map: (offset: number) => Surface, opening: Opening, slider = false, passengers: number[] = []) {
    const [x, y, w, h, radius] = opening
    if (clear) {
      const gasket = panel(new T.Shape(), ...opening)
      gasket.holes.push(panel(new T.Path(), ...windowCut(opening, .071)))
      face(gasket, map(.006), rubber)
      const glass = mappedShape(panel(new T.Shape(), ...windowCut(opening, .059)), map(.002))
      glass.deleteAttribute('uv')
      panes.push(glass)
      if (slider) {
        rectangle(map(.012), 0x515752, x, y + .137, w - .074, .018, .006)
        rectangle(map(.012), 0x515752, x + w * .12, y + h * .324, .019, h * .335, .006)
      }
      return
    }
    rectangle(map(.004), rubber, x, y, w, h, radius)
    rectangle(map(.010), (px, py) => {
      const reflection = .09 + .21 * T.MathUtils.smoothstep(py, y - .15, y + h / 2)
        + .05 * Math.sin(px * 4.35 + py * 3)
      return col.copy(windowBottom).lerp(windowTop, T.MathUtils.smoothstep(py, y - h / 2, y + h / 2)).lerp(sky, reflection)
    }, x, y, w - .071, h - .071, radius - .027)
    if (!near) return
    for (const [i, person] of passengers.entries()) {
      silhouette(map(.013), x + person, y - .18, i % 2 ? .8 : .96, i % 2 ? 0x2d3330 : 0x242828)
    }
    const pane = new T.Shape()
    const low = y - h / 2 + .07, high = y + h / 2 - .075
    const edge = x - w * .33 + .018
    pane.moveTo(edge, high)
    pane.lineTo(edge + w * .14, high)
    pane.lineTo(edge + w * .33, low)
    pane.lineTo(edge + w * .21, low)
    pane.closePath()
    face(pane, map(.014), (_x, py) => col.setHex(0x45555c).multiplyScalar(.77 + .26 * T.MathUtils.smoothstep(py, low, high)))
    if (slider) {
      rectangle(map(.016), 0x969b91, x, y + .137, w - .084, .022, .006)
      rectangle(map(.016), 0x737b77, x + w * .12, y + h * .31, .023, h * .285, .006)
    }
  }

  for (const [right, sign] of [[true, 1], [false, -1]] as const) {
    // Mirroring U preserves outward winding on the left side.
    const map = (offset: number): Surface => (u, y) => [u * sign, y, sign * (sideZ + offset)]
    const openings = right
      ? [[-1.78, 1.14], [-.48, 1.31], [.86, 1.31], [2.047, .925]]
      : [[-2.86, .84], [-1.67, 1.45], [-.10, 1.55], [1.49, 1.47], [2.82, .89]]
    const sideOpenings: Opening[] = openings.map(([x, width]) => [x, 1.934, width, .924, .088])
    const skin = sideSkin(right, near ? 22 : 10, clear ? sideOpenings : [])
    face(skin, (x, y) => [x, y, sideZ * sign], paint, !right)
    if (clear) face(skin, (x, y) => [x, y, (sideZ - .014) * sign], lining, right)
    for (const [i, [x, y, width, height, radius]] of sideOpenings.entries()) {
      window(map, [x * sign, y, width, height, radius], width > 1,
        i === 1 ? [-.24, .29] : i === 2 ? [.11] : i === 3 ? [-.16] : [])
    }
    for (const [start, end] of right ? [[-2.435, -1.85], [-.85, 1.67]] : [[-3.33, -1.85], [-.85, 1.67], [2.67, 3.33]]) {
      const x = (start + end) / 2, width = end - start
      rectangle(map(.006), 0x948023, x * sign, .626, width, .021, .008)
    }
    if (!right) rectangle(map(.012), 0x444034, 2.49 * sign, 1.282, .105, .049, .009)
    if (near) {
      rectangle(map(.012), 0xa4832a, -2.39 * sign, .52, .054, .054, .011)
      rectangle(map(.012), 0xa4832a, 1.05 * sign, .52, .048, .041, .011)
      rectangle(map(.013), 0xd78529, -2.46 * sign, .78, .121, .057, .017)
      rectangle(map(.013), 0xd78529, 1.86 * sign, 1.065, .113, .046, .015)
      rectangle(map(.010), 0x615128, -.08 * sign, .49, .09, .041, .014)
      for (const axle of wheelCenters) {
        const start = Math.asin((floorY - .43) / .522)
        const lip: Point[][] = [[], []]
        for (let i = 0; i <= 24; i++) {
          const a = Math.PI - start + (2 * start - Math.PI) * i / 24
          lip[0].push([axle + .522 * Math.cos(a), .43 + .522 * Math.sin(a), sign * (sideZ + .004)])
          lip[1].push([axle + .546 * Math.cos(a), .43 + .546 * Math.sin(a), sign * (sideZ + .012)])
        }
        sheet(lip, 0x937125, [0, 0, sign])
      }
    }
  }

  const sections = [.31, .43, .60, .87, 1.31, 1.52, 2.39, eave]
  for (const front of [true, false]) {
    const sign = front ? 1 : -1
    const map = (offset: number): Surface => (u, y) => [sign * (profile(y, front) + offset), y, -u * sign]
    const opening: Opening = front ? [0, 1.971, 1.933, .94, .083] : [0, 1.963, 1.767, .846, .103]
    const baseSections = clear ? sections.slice(0, 5) : sections
    sheet(baseSections.map(y => [[sign * profile(y, front), y, -.98], [sign * profile(y, front), y, .98]]),
      paint, [sign, 0, 0])
    if (clear) {
      // The end profile is linear above the beltline, so the window rim
      // and the adjacent corner panels meet without a warped seam.
      const endSkin = panel(new T.Shape(), 0, (1.31 + eave) / 2, 1.96, eave - 1.31, 0)
      endSkin.holes.push(panel(new T.Path(), ...windowCut(opening, .042)))
      face(endSkin, map(0), paint)
      face(endSkin, map(-.014), lining, true)
    }
    for (const side of [-1, 1]) {
      sheet(sections.map(y => Array.from({length: detail + 1}, (_, i): Point => {
        const t = Math.PI / 2 * i / detail
        return [sign * (halfLength + (profile(y, front) - halfLength) * Math.sin(t)), y,
          side * (.98 + (sideZ - .98) * Math.cos(t))]
      })), paint, [sign, 0, side])
    }
    if (front) {
      window(map, opening, false, [-.59])
      rectangle(map(.019), 0x444a47, 0, 1.95, .022, .869, .007)
      rectangle(map(.011), trim, 0, .421, 1.943, .171, .062)
      rectangle(map(.019), 0x222422, 0, .777, .97, .202, .049)
      rectangle(map(.021), 0x8a8e80, 0, .928, .151, .046, .012)
      for (let i = 0; i < (near ? 5 : 2); i++) {
        rectangle(map(.023), 0x60615c, 0, .717 + i * (near ? .030 : .12), .886, .011, .006)
      }
      for (const s of [-1, 1]) {
        rectangle(map(.014), rubber, s * .738, .795, .405, .245, .048)
        rectangle(map(.020), 0xdfd7b8, s * .705, .806, .281, .165, .036)
        rectangle(map(.021), 0xb97926, s * .884, .806, .082, .165, .027)
        rectangle(map(.024), 0xf4e7c8, s * .705, .846, .231, .025, .010)
        if (near) {
          strut(trim, map(.022)(s * .32, 1.547), map(.022)(s * .77, 1.668), .012)
          strut(trim, map(.026)(s * .56, 1.619), map(.026)(s * .90, 1.703), .016)
        }
        strut(rubber, [3.27, 2.27, s * 1.114], [3.31, 2.24, s * 1.295], .019)
        strut(rubber, [3.31, 2.24, s * 1.295], [3.34, 1.94, s * 1.295], .019)
        box(rubber, [3.35, 1.967, s * 1.304], [.082, .345, .153])
        box(0x677276, [3.302, 1.967, s * 1.304], [.022, .287, .114])
      }
      rectangle(map(.025), 0xe0dfce, 0, .492, .366, .084, .009)
    } else {
      window(map, opening, false, [-.39, .32])
      rectangle(map(.011), trim, 0, .42, 1.943, .174, .061)
      rectangle(map(.021), 0xdddcc8, 0, .78, .361, .082, .012)
      if (near) {
        for (let i = 0; i < 6; i++) rectangle(map(.016), 0x7b682b, 0, .981 + i * .047, 1.24, .014, .006)
      }
      for (const s of [-1, 1]) {
        rectangle(map(.018), trim, s * .841, .91, .220, .498, .042)
        rectangle(map(.024), 0xb52016, s * .841, 1.053, .160, .147, .026)
        rectangle(map(.024), 0xb66a19, s * .841, .916, .160, .103, .024)
        rectangle(map(.024), 0x7b1c16, s * .841, .788, .160, .127, .024)
      }
    }
  }

  const roofStations = [
    [-3.47, .98, 2.65], [-3.39, 1.10, 2.744], [-3.20, 1.15, 2.785],
    [-2.99, 1.15, 2.80], [2.99, 1.15, 2.80], [3.20, 1.15, 2.785],
    [3.39, 1.09, 2.72], [3.45, .98, 2.62],
  ]
  function roofY(t: number, crest: number) {
    return eave + (crest - eave) * Math.sqrt(Math.max(0, 1 - t ** 4))
  }
  const roof = roofStations.map(([x, w, crest]) => Array.from({length: detail * 2 + 1}, (_, i): Point => {
    const t = i / detail - 1
    return [x, roofY(t, crest), w * t]
  }))
  sheet(roof, paint, [0, 1, 0])
  if (clear) sheet(roof.map(row => row.map(([x, y, z]): Point => [x, y - .035, z * .99])), lining, [0, -1, 0])
  for (const sign of [-1, 1]) {
    const edge = sign > 0 ? roof.at(-1)! : roof[0]
    sheet([edge, edge.map(([x, , z]): Point => [x, eave, z])], paint, [sign, 0, 0])
    strut(near ? 0xc49b2a : yellow, [-3.31, eave - .015, sign * (sideZ + .004)],
      [3.31, eave - .015, sign * (sideZ + .004)], .014)
  }
  if (near) box(0xc5a150, [-.73, 2.798, 0], [.57, .012, .524])

  // Door thresholds sit just inside the exterior skin. Dark step risers
  // preserve a readable recess behind leaves as their instance transforms move.
  box(0x302f28, [0, .415, 0], [6.65, .137, 1.374])
  box(0x3d3c32, [0, .655, -.27], [6.56, .073, 1.24])
  for (const [x, width] of doorOpenings) {
    for (const side of [-1, 1]) {
      if (clear) box(0x34342d, [x + side * width * .5, 1.42, 1.04], [.046, 1.94, .18])
      else box(0x34342d, [x + side * width * .5, 1.42, .23], [.046, 1.94, 1.61])
      box(0x666351, [x + side * width * .46, 1.42, .78], [.022, 1.88, .05])
    }
    if (!clear) {
      box(0x353831, [x, 1.46, -.87], [width + .52, 1.92, .07])
      box(0x465152, [x, 1.91, -.825], [width + .35, .82, .04])
    }
    box(0x433f2c, [x, .42, .957], [width, .069, .34])
    box(0x666050, [x, .46, 1.126], [width, .018, .044])
    box(0x5b5140, [x, .526, .853], [width, .13, .18])
    box(rubber, [x + width / 2 + .007, 1.423, 1.117], [.024, 1.956, .068])
    box(rubber, [x - width / 2 - .007, 1.423, 1.117], [.024, 1.956, .068])
    box(rubber, [x, 2.393, 1.116], [width, .035, .068])
    if (near) strut(0xb99a55, [x - width * .39, .66, .892], [x - width * .39, 2.265, .892], .016)
  }
  if (clear) {
    // Close the inside of the arches without filling the wheel opening
    // on the exterior. Leave clearance for the moving tire and hub.
    for(const x of wheelCenters)for(const side of [-1,1]){
      box(0x262725,[x,.69,side*.757],[1.063,.562,.063])
      box(0x373931,[x,.986,side*.935],[1.063,.072,.404])
      for(const lip of [-1,1])box(0x292a25,[x+lip*.52,.68,side*.934],[.036,.548,.404])
    }
    box(0x303331, [3.29, 1.405, -.33], [.31, .225, 1.20])
    box(0x414541, [3.15, 1.497, -.57], [.28, .105, .45])
    strut(trim, [3.17, 1.26, -.59], [2.98, 1.55, -.59], .027)
    const steering = new T.TorusGeometry(.147, .015, 8, 24)
    steering.rotateY(1.06)
    steering.translate(2.98, 1.55, -.59)
    add(steering, rubber)
    strut(rubber, [2.98, 1.55, -.723], [2.98, 1.55, -.457], .012)
    for (const [x, width] of doorOpenings) {
      const columnX = x + width * .37
      strut(0xaa9360, [columnX, .68, .87], [columnX, 2.26, .87], .015)
      strut(0xaa9360, [columnX, 1.15, .87], [columnX, 1.15, .49], .015)
    }
  }
  const merged = mergeGeometries(pieces)!
  for (const piece of pieces) piece.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

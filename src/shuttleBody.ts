import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
type Surface = (u: number, y: number) => Point
type Tint = number | ((x: number, y: number, z: number) => T.Color)

const floor = .36
const eave = 2.46
const axles = [-1.78, 1.78]
const levels = [floor, .44, .55, .70, .86, .97, 1.1, 1.22, 1.31, 1.88, 2.05, 2.11, 2.20, 2.32, eave]
const nose = [2.74, 2.86, 2.925, 2.915, 2.905, 2.876, 2.83, 2.78, 2.69, 2.1428, 1.9796, 1.920, 1.853, 1.78, 1.67]
const tail = [2.79, 2.90, 2.925, 2.915, 2.907, 2.90, 2.894, 2.89, 2.886, 2.864, 2.856, 2.852, 2.846, 2.829, 2.80]
const width = [.925, .944, .967, .972, .974, .975, .975, .975, .975, .975, .975, .975, .961, .932, .855]
const black = 0x23292a
const rubber = 0x232827

function interpolate(values: number[], y: number) {
  for (let i = 1; i < levels.length; i++) {
    if (y <= levels[i]) return T.MathUtils.lerp(values[i - 1], values[i], (y - levels[i - 1]) / (levels[i] - levels[i - 1]))
  }
  return values[values.length - 1]
}

function endX(y: number, z: number, front: boolean) {
  const transverse = Math.abs(z) / interpolate(width, y)
  const hood = front ? 1 - T.MathUtils.smoothstep(y, 1.20, 1.31) : 0
  const curve = (front ? .053 + .105 * hood : .009) * transverse ** 2 + (front ? .085 : .103) * transverse ** 8
  return (front ? 1 : -1) * (interpolate(front ? nose : tail, y) - curve)
}

function rounded(path: T.Path, x: number, y: number, w: number, h: number, r: number) {
  const left = x - w / 2, right = x + w / 2, bottom = y - h / 2, top = y + h / 2
  path.moveTo(left + r, bottom)
  path.lineTo(right - r, bottom)
  path.quadraticCurveTo(right, bottom, right, bottom + r)
  path.lineTo(right, top - r)
  path.quadraticCurveTo(right, top, right - r, top)
  path.lineTo(left + r, top)
  path.quadraticCurveTo(left, top, left, top - r)
  path.lineTo(left, bottom + r)
  path.quadraticCurveTo(left, bottom, left + r, bottom)
  return path
}

export function shuttleBody(near: boolean, panes?: T.BufferGeometry[]): T.BufferGeometry {
  const pieces: T.BufferGeometry[] = []
  const glazed = near ? panes : undefined
  const subdivisions = near ? 6 : 3
  const color = new T.Color()
  const paint: Tint = (x, y) => color.setHex(0xf5f3e9).multiplyScalar(
    .78 + .22 * T.MathUtils.smoothstep(y, floor, 1.55) + .055 * T.MathUtils.smoothstep(y, 2.11, 2.58)
    - .08 * T.MathUtils.smoothstep(Math.abs(x), 2.25, 2.90) * (1 - T.MathUtils.smoothstep(y, .45, .70)),
  )
  const reflection = new T.Color(0x758a95)
  const glass: Tint = (x, y, z) => color.setHex(0x293a43).lerp(reflection,
    .13 + .38 * T.MathUtils.smoothstep(y, 1.37, 2.15) + .075 * Math.sin(x * 7 + y * 4 + z * 2),
  )

  function add(g: T.BufferGeometry, tint: Tint) {
    g.deleteAttribute('uv')
    const vertices = g.getAttribute('position')
    const colors = new Float32Array(vertices.count * 3)
    for (let i = 0; i < vertices.count; i++) {
      const c = typeof tint === 'number' ? color.setHex(tint) : tint(vertices.getX(i), vertices.getY(i), vertices.getZ(i))
      c.toArray(colors, i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }

  function sheet(grid: Point[][], outward: Point, tint: Tint) {
    const columns = grid[0].length
    const p = new T.Vector3(...grid[0][0])
    const right = new T.Vector3(...grid[0][1]).sub(p)
    const up = new T.Vector3(...grid[1][0]).sub(p)
    const flip = right.cross(up).dot(new T.Vector3(...outward)) < 0
    const indices: number[] = []
    for (let row = 0; row < grid.length - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const a = row * columns + column, b = a + 1, c = a + columns, d = c + 1
        indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(grid.flat(2), 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g, tint)
  }

  let curveDetail = 0
  function shapedGeometry(shape: T.Shape, map: Surface) {
    const g = new T.ShapeGeometry(shape, subdivisions)
    if (curveDetail) {
      const planar = g.getAttribute('position')
      const points = Array.from({length: planar.count}, (_, i): Point => [planar.getX(i), planar.getY(i), 0])
      const horizontal = points.map(point => point[0])
      const span = Math.max(...horizontal) - Math.min(...horizontal)
      const rounds = Math.min(curveDetail, span > 1 ? 3 : span > .57 ? 2 : span > .23 ? 1 : 0)
      let triangles = Array.from(g.index!.array)
      // Curved end panels share edge midpoints so the glass follows the body
      // from pillar to pillar instead of disappearing behind the convex skin.
      for (let round = 0; round < rounds; round++) {
        const mids = new Map<number, number>()
        const stride = points.length
        const split: number[] = []
        function mid(a: number, b: number) {
          const key = Math.min(a, b) * stride + Math.max(a, b)
          const existing = mids.get(key)
          if (existing !== undefined) return existing
          const index = points.length
          const [x, y] = points[a], [u, v] = points[b]
          points.push([(x + u) / 2, (y + v) / 2, 0])
          mids.set(key, index)
          return index
        }
        for (let i = 0; i < triangles.length; i += 3) {
          const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2]
          const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a)
          split.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
        }
        triangles = split
      }
      g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
      g.deleteAttribute('normal')
      g.setIndex(triangles)
    }
    const positions = g.getAttribute('position')
    for (let i = 0; i < positions.count; i++) positions.setXYZ(i, ...map(positions.getX(i), positions.getY(i)))
    g.computeVertexNormals()
    g.deleteAttribute('uv')
    return g
  }

  function face(shape: T.Shape, map: Surface, tint: Tint) {
    add(shapedGeometry(shape, map), tint)
  }

  function outline(points: number[][]) {
    return new T.Shape(points.map(([u, y]) => new T.Vector2(u, y)))
  }

  function polygon(points: [number, number][], map: Surface, tint: Tint) {
    face(outline(points), map, tint)
  }

  function windowPane(skin: T.Shape, frame: T.Shape, opening: T.Shape, frameMap: Surface, glassMap: Surface, tint = rubber) {
    if (glazed) {
      // Using the same opening keeps the trim and painted shell clear behind the glass.
      skin.holes.push(opening)
      frame.holes.push(opening)
      glazed.push(shapedGeometry(opening, glassMap))
    } else {
      face(opening, glassMap, glass)
    }
    face(frame, frameMap, tint)
  }

  function rect(map: Surface, tint: Tint, x: number, y: number, w: number, h: number, r = .018) {
    // Thin grille slats and trim only curve across the vehicle. A strip
    // avoids subdividing each tiny rounded corner into hundreds of faces.
    if (curveDetail && w > .23 && h < .13) {
      const n = near ? 10 : 6
      sheet([y - h / 2, y + h / 2].map(v => Array.from({length: n + 1},
        (_, i) => map(x + (i / n - .5) * w, v))), [Math.sign(map(x, y)[0]), 0, 0], tint)
      return
    }
    const shape = new T.Shape()
    rounded(shape, x, y, w, h, Math.min(r, w / 2, h / 2))
    face(shape, map, tint)
  }

  function box(tint: Tint, at: Point, size: Point) {
    add(new T.BoxGeometry(...size).translate(...at), tint)
  }

  function oval(tint: Tint, at: Point, scale: Point) {
    add(new T.SphereGeometry(1, near ? 10 : 6, near ? 6 : 4).scale(...scale).translate(...at), tint)
  }

  function rod(tint: Tint, from: Point, to: Point, r: number) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to)
    const axis = b.sub(a)
    const g = new T.CylinderGeometry(r, r, axis.length(), near ? 8 : 5)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize()))
    a.addScaledVector(axis, .5)
    add(g.translate(a.x, a.y, a.z), tint)
  }

  function people(map: Surface, x: number, y: number, garment: number, skin: number) {
    const shirt = new T.Shape()
    shirt.moveTo(x - .164, y - .13)
    shirt.quadraticCurveTo(x - .14, y - .018, x - .061, y + .011)
    shirt.quadraticCurveTo(x + .097, y + .04, x + .15, y - .087)
    shirt.lineTo(x + .156, y - .13)
    shirt.closePath()
    face(shirt, map, garment)
    const head = new T.Shape()
    head.absellipse(x + .009, y + .087, .064, .082, 0, Math.PI * 2, false, -.13)
    face(head, map, skin)
    const hair = new T.Shape()
    hair.moveTo(x - .054, y + .09)
    hair.quadraticCurveTo(x - .073, y + .17, x + .017, y + .17)
    hair.quadraticCurveTo(x + .081, y + .162, x + .065, y + .087)
    hair.quadraticCurveTo(x + .046, y + .143, x - .054, y + .09)
    face(hair, map, 0x343332)
  }

  function sideWindow(skin: T.Shape, map: (offset: number) => Surface, x: number, w: number, rider: number) {
    const frame = new T.Shape()
    const opening = new T.Shape()
    rounded(frame, x, 1.811, w, .653, .076)
    rounded(opening, x, 1.815, w - .043, .606, .053)
    windowPane(skin, frame, opening, map(.005), map(.010))
    if (near && !glazed) {
      people(map(.014), x + w * .18, 1.661, rider ? 0x454a46 : 0x3d4c59, rider ? 0x67615a : 0x595651)
      polygon([[x - w * .41, 2.08], [x - w * .28, 2.08], [x + w * .03, 1.54], [x - w * .12, 1.54]], map(.016), 0x506571)
    }
    rect(map(.018), 0x454d4c, x, 1.936, w - .045, .014, .004)
    rect(map(.019), 0x434a47, x + w * .14, 2.014, .018, .161, .004)
  }

  for (const sign of [1, -1]) {
    // U is mirrored on the left so both skins keep outward-facing winding.
    const map = (offset: number): Surface => (u, y) => [u * sign, y, sign * (interpolate(width, y) + offset)]
    const skin = new T.Shape()
    const zFloor = interpolate(width, floor)
    skin.moveTo(endX(floor, zFloor, false) * sign, floor)
    for (const axle of axles) {
      // The arc follows the actual axle center and leaves clearance for steering.
      const steps = near ? 20 : 10
      const start = Math.asin((floor - .355) / .435)
      const lip: Point[][] = [[], []]
      for (let i = 0; i <= steps; i++) {
        const angle = Math.PI - start - (Math.PI - 2 * start) * i / steps
        const x = axle + .435 * Math.cos(angle), y = .355 + .435 * Math.sin(angle)
        skin.lineTo(x * sign, y)
        lip[0].push(map(.003)(x * sign, y))
        lip[1].push(map(.012)((axle + .464 * Math.cos(angle)) * sign, .355 + .464 * Math.sin(angle)))
      }
      sheet(lip, [0, 0, sign], 0xd6d8d0)
      sheet([lip[0], lip[0].map(([x, y, z]) => [x, y, z - .18 * sign])], [0, -1, 0], 0x272c2b)
    }
    for (const y of levels) skin.lineTo(endX(y, interpolate(width, y), true) * sign, y)
    for (const y of [...levels].reverse()) skin.lineTo(endX(y, interpolate(width, y), false) * sign, y)
    skin.closePath()
    if (sign === 1) skin.holes.push(rounded(new T.Path(), .51, 1.37, 1.02, 1.80, .058))
    const windows = sign === 1 ? [[-1.995, 1.29], [-.696, 1.12]] : [[-1.995, 1.29], [-.66, 1.17], [.565, 1.14]]
    for (const [i, [x, w]] of windows.entries()) sideWindow(skin, map, x * sign, w, i % 2)
    const cabFrame = outline([[1.109, 1.415], [1.109, 2.121], [1.745, 2.121], [1.884, 2.053], [2.410, 1.488], [2.368, 1.416]]
      .map(([x, y]) => [x * sign, y]))
    const cabOpening = outline([[1.15, 1.454], [1.15, 2.081], [1.735, 2.081], [1.855, 2.026], [2.335, 1.510], [2.323, 1.454]]
      .map(([x, y]) => [x * sign, y]))
    windowPane(skin, cabFrame, cabOpening, map(.006), map(.010))
    // Keep the beltline planar between arches. Spanning the curved sill
    // and roof in one triangle created diagonal highlights across the door.
    face(skin, (u, y) => [u * sign, y, sign * (y < .79 && Math.abs(u) < 2.4 ? .971 : interpolate(width, y))], paint)
    if (near && !glazed) people(map(.013), 1.63 * sign, 1.610, 0x40494e, 0x685f52)
    rect(map(.017), rubber, 1.863 * sign, 1.656, .022, .414)
    rect(map(.010), black, 1.225 * sign, 1.327, .16, .045, .018)
    rect(map(.007), 0x53554e, 1.085 * sign, 1.435, .009, 1.45, .003)
    rect(map(.008), 0x666966, 1.644 * sign, 1.063, 1.07, .011, .004)
    rect(map(.010), 0x969a92, -1.432 * sign, 1.138, 2.50, .012, .005)
    rect(map(.013), 0x515751, -1.454 * sign, .793, 2.43, .048)
    rect(map(.013), 0x515751, 1.67 * sign, .792, 1.16, .048)
    rect(map(.012), 0xb4712d, 2.234 * sign, .969, .13, .046)
    if (sign === 1) rect(map(.012), 0x4a4c45, -.547, 1.103, .96, .025)
    if (sign < 0) rect(map(.013), 0x515751, .515 * sign, .793, 1.49, .048)

    rod(black, [2.117, 1.465, sign * .945], [2.097, 1.483, sign * 1.115], .028)
    rod(black, [2.097, 1.483, sign * 1.115], [2.085, 1.562, sign * 1.128], .018)
    oval(black, [2.085, 1.589, sign * 1.135], [.065, .137, .078])
    oval(0x7d9093, [2.039, 1.590, sign * 1.140], [.023, .107, .054])
  }

  // The doorway remains open in the body mesh so the host can animate its panel.
  box(black, [.51, .492, .859], [1.02, .05, .215])
  box(0x303534, [.51, .585, .747], [1.02, .155, .083])
  box(0x383d39, [.014, 1.369, .86], [.027, 1.737, .19])
  box(0x383d39, [1.006, 1.369, .86], [.027, 1.737, .19])
  box(0x333733, [.51, 2.244, .86], [1.02, .035, .19])
  if (glazed) {
    for(const x of axles)for(const side of [-1,1]){
      box(0x272b2a,[x,.593,side*.728],[.894,.46,.049])
      box(0x424540,[x,.813,side*.837],[.90,.052,.225])
      for(const lip of [-1,1])box(0x272b2a,[x+lip*.437,.586,side*.837],[.028,.436,.224])
    }
    box(0x343531, [0, .53, 0], [5.25, .16, 1.67])
    box(0x414542, [-.14, 1.02, -.845], [4.98, .78, .068])
    box(0x414542, [-1.34, 1.04, .87], [2.68, .81, .078])
    box(0x414542, [1.69, .988, .815], [1.38, .73, .078])
    box(0x77796d, [-.51, 2.430, 0], [4.20, .032, 1.66])
    box(0x383d3b, [2.195, 1.173, 0], [.48, .231, 1.61])
    add(new T.TorusGeometry(.139, .015, 6, 20).rotateY(1.2).translate(1.947, 1.423, -.49), black)
    rod(black, [1.947, 1.423, -.49], [2.163, 1.262, -.49], .026)
  } else {
    box(0x353a37, [1.016, 1.35, .088], [.044, 1.73, 1.39])
    box(0x262b28, [.51, 1.348, -.60], [1.0, 1.655, .12])
    box(0x343531, [0, .53, 0], [4.53, .16, 1.38])
    for (const x of [-.42, -.99, -1.61]) {
      box(0x454a41, [x, .91, .57], [.12, .57, .39])
      box(0x464c42, [x + .13, .695, .57], [.33, .103, .39])
    }
  }
  if (near) {
    rod(0x8c7b51, [.078, .62, .715], [.078, 2.25, .715], .021)
    rod(0x8c7b51, [.078, 1.48, .715], [.078, 1.48, .214], .016)
    if (!glazed) box(0x494a42, [.57, .958, -.22], [.12, .60, .47])
  }

  const sections = near ? 20 : 12
  const across = Array.from({length: sections + 1}, (_, i) => i / sections * 2 - 1)
  curveDetail = near ? 3 : 2
  for (const front of [true, false]) {
    const sign = front ? 1 : -1
    const map = (offset: number): Surface => (u, y) => {
      const z = -sign * u
      return [endX(y, z, front) + sign * offset, y, z]
    }
    const panelGrid = (rows: number[]) => rows.map(y => across.map(u => map(0)(interpolate(width, y) * u, y)))
    const bandFloor = front ? 1.31 : 1.44
    const bandCeiling = front ? 2.11 : 2.20
    const bandLevels = [bandFloor, ...levels.filter(y => y > bandFloor && y < bandCeiling), bandCeiling]
    const band = outline([
      ...across.map(u => [u * interpolate(width, bandFloor), bandFloor]),
      ...bandLevels.slice(1, -1).map(y => [interpolate(width, y), y]),
      ...[...across].reverse().map(u => [u * interpolate(width, bandCeiling), bandCeiling]),
      ...bandLevels.slice(1, -1).reverse().map(y => [-interpolate(width, y), y]),
    ])
    if (glazed) {
      // Preserve the end-panel grid above and below the window band to retain the hood and roof profiles.
      sheet(panelGrid([...levels.filter(y => y < bandFloor), bandFloor]), [sign, 0, 0], paint)
      sheet(panelGrid([bandCeiling, ...levels.filter(y => y > bandCeiling)]), [sign, 0, 0], paint)
    } else {
      sheet(panelGrid(levels), [sign, 0, 0], paint)
    }
    sheet(levels.slice(0, 4).map((y, row) => across.map(u => map(.008 + [0, .018, .022, .001][row])(interpolate(width, y) * .988 * u, y))),
      [sign, 0, 0], (x, y) => color.setHex(0x545a59).multiplyScalar(.66 + .43 * (y - floor) / .34))
    if (front) {
      const frame = outline([[-.851, 1.312], [.851, 1.312], [.841, 1.962], [.777, 2.102], [-.777, 2.102], [-.841, 1.962]])
      const opening = outline([[-.804, 1.344], [.804, 1.344], [.803, 1.953], [.745, 2.069], [-.745, 2.069], [-.803, 1.953]])
      windowPane(band, frame, opening, map(.009), map(.017))
      polygon([[-.805, 1.918], [.805, 1.918], [.745, 2.07], [-.745, 2.07]], map(.023), 0x20323a)
      if (near && !glazed) {
        people(map(.022), .48, 1.499, 0x3b4650, 0x675e58)
        polygon([[-.69, 1.917], [-.48, 1.917], [-.16, 1.375], [-.34, 1.375]], map(.023), 0x475e6a)
      }
      for (const u of [-.40, .36]) {
        const a = map(.024)(u - .19, 1.393)
        const b = map(.026)(u + .09, 1.50)
        rod(0x232827, a, b, .009)
        rod(0x202623, b, map(.027)(u + .31, 1.525), .012)
      }
      polygon([[-.657, .749], [.657, .749], [.710, .959], [-.710, .959]], map(.022), black)
      for (let i = 0; i < (near ? 5 : 3); i++) {
        const y = .778 + i * (near ? .035 : .058)
        rect(map(.029), 0x444b4b, 0, y, 1.29 + (y - .8) * .26, .013)
      }
      for (const s of [-1, 1]) {
        polygon([[s * .657, .782], [s * .912, .753], [s * .948, .875], [s * .891, .966], [s * .655, .953]], map(.025), 0x8a918c)
        polygon([[s * .675, .805], [s * .882, .788], [s * .906, .892], [s * .872, .937], [s * .674, .925]], map(.031), 0xc0c0ad)
        rect(map(.038), 0xb49364, s * .861, .843, .066, .062)
        if (near) rect(map(.042), 0xd8d7c3, s * .749, .884, .112, .037)
      }
      rect(map(.02), black, 0, 1.251, .815, .069)
      for (const y of [.522, .569]) rect(map(.029), 0x333a38, 0, y, 1.03, .017)
      rect(map(.039), 0xcaccc2, 0, .466, .405, .081)
      rect(map(.043), 0x536e8a, -.181, .466, .028, .069)
    } else {
      for (const s of [-1, 1]) {
        const frame = new T.Shape()
        const opening = new T.Shape()
        rounded(frame, s * .399, 1.842, .704, .672, .068)
        rounded(opening, s * .399, 1.843, .654, .625, .049)
        windowPane(band, frame, opening, map(.008), map(.013), black)
        rect(map(.015), 0x6b6860, s * .134, 1.129, .106, .056)
        rect(map(.017), 0x412b27, s * .875, 1.025, .152, .453, .032)
        rect(map(.020), 0x832c29, s * .875, 1.128, .111, .195)
        rect(map(.022), 0xc79555, s * .875, .996, .111, .052)
        rect(map(.021), 0x9d3d36, s * .875, .903, .111, .114)
      }
      rect(map(.017), 0x686c64, 0, 1.424, .014, 1.889, .004)
      rect(map(.027), 0x8d8b7c, .18, .846, .46, .122)
      rect(map(.032), 0xd0d0c2, .18, .846, .409, .082)
      rect(map(.035), 0x516c87, -.004, .846, .026, .068)
      rect(map(.016), 0x851d1a, 0, 2.267, .272, .043)
    }
    if (glazed) face(band, map(0), paint)
  }

  const roofRows = near ? 16 : 8
  sheet(Array.from({length: roofRows + 1}, (_, i) => {
    const s = i / roofRows
    return across.map(u => {
      const z = interpolate(width, eave) * u
      const x = T.MathUtils.lerp(endX(eave, z, false), endX(eave, z, true), s)
      const rise = Math.pow(Math.max(0, 1 - u * u), .77)
      const ends = Math.min(1, Math.sin(Math.PI * s) * 3.5)
      return [x, eave + .14 * rise * ends, z] as Point
    })
  }), [0, 1, 0], paint)
  if (near) box(0xd5d8ce, [-.5, 2.60, 0], [.51, .024, .58])

  const result = mergeGeometries(pieces)!
  for (const piece of pieces) piece.dispose()
  result.computeBoundingSphere()
  return result
}

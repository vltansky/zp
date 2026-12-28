import type {Area,Point} from './types.ts'

// ZP JAM 16 at 0:48, looking along the tyre row. The red cheeks stand
// behind the blue frames beside the cross path. Spacing is estimated.
export const panelCentre:Point=[551,564]
// The downhill posts need extra length below the centre anchor on the east slope.
export const frameEmbed=.24

// The 261° and 273° views overlap on the fourth loop bench. Project the
// six visible centres onto the street side of the path (OSM 1158144123).
export const seatYaw=Math.atan2(27.08,43.25)
const loopSeats=[549.5,547.2,544.4,542.1,534.55,532.18].map(z=>
  ['bench',555.66+2.55+(z-530.73)*Math.tan(seatYaw),z,.5,1.84] as const)

// Width and depth describe the solid core, leaving gaps between groups.
export const equipment=[
  // ReporterUA 10.10.2015: blue steel on the north pad. The cross path
  // separates it from the striped vaults and painted frames on rubber.
  ['wallBars',552.5,568,3.6,1.2],
  ['lowRails',546.9,553.8,1.2,2.86],['rails',559.5,556,1.5,3],
  ['bars',549,550,3.6,.22],['rails',559,563,1.5,3],
  ['ladder',546,568,1.35,3.4],['ladder',559,568,1.35,3.4],
  // On the north edge a white press with a red back sits beyond the
  // lower blue station. The green bench faces the street on the east.
  ['press',552.6,547.85,1.52,2.26],['dip',555.62,547.15,1.42,1.06],
  ['incline',556.25,554.95,1.24,3.46],
  ['bench',551,544.53,.48,1.72],...loopSeats,
  ['vault',568,580,1.2,2.8],['vault',565,585,1.2,2.8],
  ['frame',555,584,3.6,1.5],['frame',554,593,3.6,1.5],
  // The two panorama bearings meet at the north tyre, 3.2 m from the centre.
  ['tyres',560,582.4,.8,7.2],
  ['table',545,589,1.45,3.2],['table',545,595,1.45,3.2],
  ['bench',507,404,.65,2.15],['bin',507,405.7,.54,.54],
  ['bench',517,417,.65,2.15],['bin',517,415,.54,.54],
  ['light',549,467.6,.19,.19],
] as const
export type Equipment=typeof equipment[number][0]

export function equipmentBarriers(line:import('./playClimb.ts').PlayLine){
  for(const [kind,x,z,w,d] of equipment){
    const r=Math.min(w,d)/2
    const yaw=kind==='bench'&&x>555?seatYaw:0
    const u=w/2-r+Math.sin(yaw)*(d/2-r),v=Math.cos(yaw)*(d/2-r)
    const top=kind==='bench'?.48:kind==='table'?.99:kind==='vault'?1.3:kind==='tyres'?.36:
      kind==='frame'||kind==='ladder'?2.27:kind==='wallBars'?2.52:kind==='rails'?1.24:undefined
    line([x-u,z-v],[x+u,z+v],r,top)
  }
}

export function paintRecreation(g:CanvasRenderingContext2D,areas:Area[]){
  g.save()
  // The two mapped pitch polygons are already part of the city.
  for(const a of areas){
    if(a.type!=='pitch')continue
    const [x,z]=a.p[0]
    if(x===542.23&&z===546.02){
      // The satellite picture and the 2016 panoramas agree on one pale pad
      // without court lines, edged by a narrow kerb.
      g.fillStyle='#0008d6';g.beginPath()
      for(const p of a.p)g.lineTo(...p)
      g.closePath();g.fill()
      g.strokeStyle='#0000ff';g.lineWidth=.22;g.stroke()
    }
    if(x===538.02&&z===576.81){
      g.fillStyle='#0027bb';g.beginPath()
      for(const p of a.p)g.lineTo(...p)
      g.fill()
    }
  }
  g.restore()
}

import type {Area,Point} from './types.ts'

// ZP JAM 16 at 0:48, looking along the tyre row. The red cheeks stand
// behind the blue frames beside the cross path. Spacing is estimated.
export const panelCentre:Point=[551,564]
// The downhill posts need extra length below the centre anchor on the east slope.
export const frameEmbed=.24

// Width and depth describe the solid core, leaving gaps between groups.
export const equipment=[
  // ReporterUA 10.10.2015: blue steel on the north pad. The cross path
  // separates it from the striped vaults and painted frames on rubber.
  ['rings',554,555,3.6,.22],
  ['bars',549,557,3.6,.22],['rails',559.5,556,1.5,3],
  ['bars',549,550,3.6,.22],['rails',559,563,1.5,3],
  ['ladder',546,569,3.4,1.35],['ladder',559,569,3.4,1.35],
  ['vault',568,580,1.2,2.8],['vault',565,585,1.2,2.8],
  ['frame',555,584,3.6,1.5],['frame',554,593,3.6,1.5],
  ['tyres',560,586,.8,7.2],
  ['table',545,589,1.45,3.2],['table',545,595,1.45,3.2],
  ['bench',507,404,.65,2.15],['bin',507,405.7,.54,.54],
  ['bench',517,417,.65,2.15],['bin',517,415,.54,.54],
  ['tunnel',544.4,453.6,2.55,1.2],['fence',540,448.9,6,.1],['light',549,467.6,.19,.19],
] as const
export type Equipment=typeof equipment[number][0]

export function equipmentBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const [,x,z,w,d] of equipment){
    const r=Math.min(w,d)/2
    line([x-w/2+r,z-d/2+r],[x+w/2-r,z+d/2-r],r)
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

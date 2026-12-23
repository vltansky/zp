import type {Area,Point} from './types.ts'

// Width and depth describe the solid core, leaving gaps between groups.
export const equipment=[
  ['vault',519,290,1.3,3.2],['vault',524,286,1.3,3.2],
  ['rails',524,294,1.5,3],['bars',518,284,3.6,.22],
  ['bench',507,404,.65,2.15],['bin',507,405.7,.54,.54],
  ['bench',517,417,.65,2.15],['bin',517,415,.54,.54],
  ['basket',553,548,.28,.28],['basketBack',553,570,.28,.28],
  ['bars',547,585,3.6,.22],['rails',552,586,1.5,3],
  ['ladder',557,583,3.4,1.35],['bars',546,595,3.6,.22],
  ['tunnel',476,788,2.55,1.2],['fence',484,784.6,6,.1],['light',487,785.5,.19,.19],
] as const
export type Equipment=typeof equipment[number][0]

export function equipmentBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const [,x,z,w,d] of equipment){
    const r=Math.min(w,d)/2
    line([x-w/2+r,z-d/2+r],[x+w/2-r,z+d/2-r],r)
  }
}

function pad(x:number,z:number,w:number,d:number):Point[]{
  return [[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]
}
export const recreationAreas:Area[]=[
  pad(522,289,6,8),pad(476,788,1.8,1),
].map(p=>({type:'playground',surface:'ground',p}))

export function paintRecreation(g:CanvasRenderingContext2D,areas:Area[]){
  g.save()
  for(const a of recreationAreas){
    if(!areas.includes(a))continue
    g.beginPath()
    for(const p of a.p)g.lineTo(...p)
    g.closePath()
    g.fillStyle='#450016'
    g.lineJoin='round'
    for(const width of [1.63,.97,.45]){
      g.lineWidth=width;g.strokeStyle='#58001852';g.stroke()
    }
    g.fill()
  }
  // The two mapped pitch polygons are already part of the city.
  for(const a of areas){
    if(a.type!=='pitch')continue
    const [x,z]=a.p[0]
    if(x===542.23&&z===546.02){
      g.fillStyle='#008217';g.fillRect(545,548,16,23)
      g.strokeStyle='#ffffff';g.lineWidth=.15;g.strokeRect(546,549,14,20)
      g.fillStyle='#ffffff';g.fillRect(546,558.92,14,.16)
      for(const end of [549,569]){
        g.strokeRect(551,end,4,end===549?4:-4)
        g.beginPath();g.arc(553,end,6,end===549?0:Math.PI,end===549?Math.PI:2*Math.PI);g.stroke()
      }
      g.beginPath();g.arc(553,559,1.85,0,Math.PI*2);g.stroke()
    }
    if(x===538.02&&z===576.81){
      g.fillStyle='#490518';g.beginPath()
      for(const p of a.p)g.lineTo(...p)
      g.fill()
      g.fillStyle='#007820'
      g.fillRect(543,581,17,7);g.fillRect(543,590,9,6)
    }
  }
  g.restore()
}

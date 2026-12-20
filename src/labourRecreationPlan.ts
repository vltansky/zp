import type {Area,Point} from './types.ts'

// Width and depth describe the solid core, leaving gaps between groups.
// The 2015 driving school coexists with the older fortress by request.
export const equipment=[
  ['fort',467,205,6.6,1.9],['slide',465,207.5,1,3.4],
  ['butterflies',473,206,4,1.65],['rocker',469,211,3,.5],
  ['mural',469,199,9,.22],
  ['trampoline',514,182,4,4],['castle',520,181,4,4],
  ['maze',514,204,4.5,3.5],['darts',519,206,2,.7],
  ['pond',484,207,2.7,2.7],['hockey',484,213,2.2,1.2],
  ['car',480,207,1,1.65],['car',478,207,1,1.65],
  ['crossing',541,293,.13,.13],['stop',551,303,.13,.13],
  ['car',536,302,1,1.65],['car',547,305,1,1.65],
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
  for(const [kind,x,z,w,d] of equipment){
    const r=Math.min(w,d)/2
    if(kind==='trampoline')line([x,z+1.9],[x,z+2.25],.32)
    line([x-w/2+r,z-d/2+r],[x+w/2-r,z+d/2-r],r)
  }
}

function pad(x:number,z:number,w:number,d:number):Point[]{
  return [[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]
}
const driving:Point[]=[[533,289],[542,289],[563,307],[561,309],[533,309]]
export const recreationAreas:Area[]=[
  pad(469,206,9,8),pad(517,181.5,6.5,3.5),pad(516,205,5,3.5),pad(482,210,5,5),
  driving,pad(522,289,6,8),pad(476,788,1.8,1),
].map(p=>({type:'playground',surface:'ground',p}))

// Ground-mask strokes drape the course over the actual terrain. Internal
// lanes belong to the miniature town and must stay out of the road graph.
export function paintRecreation(g:CanvasRenderingContext2D,areas:Area[]){
  g.save()
  for(const a of recreationAreas){
    if(!areas.includes(a))continue
    g.beginPath()
    for(const p of a.p)g.lineTo(...p)
    g.closePath()
    g.fillStyle=a.p===driving?'#940000':'#450016'
    g.fill()
  }
  if(areas.some(a=>a.p===driving)){
    g.beginPath()
    g.moveTo(536,302)
    g.lineTo(536,295)
    g.quadraticCurveTo(536,289,542,294)
    g.lineTo(554,304)
    g.quadraticCurveTo(557,306,552,306)
    g.lineTo(540,306)
    g.quadraticCurveTo(536,306,536,302)
    g.moveTo(536,298)
    g.lineTo(547,298)
    g.moveTo(543,298)
    g.lineTo(543,306)
    g.lineJoin='round'
    for(const [width,color] of [[3.5,'#0000cf'],[3.12,'#009508']] as const){
      g.lineWidth=width;g.strokeStyle=color;g.stroke()
    }
    g.lineWidth=.14;g.strokeStyle='#ffffff';g.setLineDash([.82,.56]);g.stroke()
    g.setLineDash([])
    g.fillStyle='#ffffff'
    for(let i=0;i<6;i++){
      g.fillRect(539.2,296.65+i*.46,1.12,.25)
      g.fillRect(548.65,304.65+i*.46,1.12,.25)
    }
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
  g.globalCompositeOperation='destination-out'
  for(const [,x,z,w,d] of equipment){
    g.save();g.translate(x,z);g.scale(w*.71+.24,d*.71+.24)
    const fade=g.createRadialGradient(0,0,.2,0,0,1)
    fade.addColorStop(0,'#0000008a');fade.addColorStop(1,'#00000000')
    g.fillStyle=fade;g.fillRect(-1,-1,2,2);g.restore()
  }
  g.restore()
}

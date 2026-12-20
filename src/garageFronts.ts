import type {Point,Elevation} from './types.ts'
import type {Face} from './masonry.ts'

type Obstacle=(x:number,z:number,r:number)=>boolean
const paints=[0x676a57,0x586962,0x805047,0x64727a,0x625855,0x536257]

// Clockwise building rings put the approach on the left. A single box
// opens on its narrow end, a shared strip along its long side.
export function garageFronts(ring:Point[],blocked?:Obstacle){
  const sides=ring.map(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
    const u=(a-x)/length,v=(b-z)/length
    const depth=Math.max(...ring.map(([px,pz])=>(px-x)*v-(pz-z)*u))
    const score=[1.45,3,5,7].filter(d=>!blocked?.((x+a)/2-v*d,(z+b)/2+u*d,.82)).length
    return {i,length,depth,score,u,v}
  })
  const row=sides.some(s=>s.length>=9)
  // Steel boxes are mapped from 2.1 m wide; their end still takes a door.
  // A ring deeper than its longest straight side (an L or a bent row) opens
  // on that side, so every mapped garage shows at least one door.
  const open=sides.filter(s=>s.score&&s.length>=2&&s.depth>=3)
  let candidates=open.filter(s=>row?s.length>=Math.max(8,s.depth*.95):s.length<=s.depth*1.1)
  if(!candidates.length&&row)candidates=open.filter(s=>s.length>=8)
  // A deep single bay between parallel garages may have no exposed long wall.
  // Prefer an accessible end over placing doors against either neighbour.
  if(!candidates.length&&row)candidates=open.filter(s=>s.length<s.depth)
  candidates.sort((a,b)=>b.score-a.score||b.length-a.length)
  const front=candidates[0],indices=new Set<number>()
  if(front){
    indices.add(front.i)
    if(row&&front.depth>=10){
      const back=candidates.find(s=>s.u*front.u+s.v*front.v<-.94)
      if(back)indices.add(back.i)
    }
  }
  return indices
}

export function garageDoors(f:Face,id:number,top:number,height:Elevation,lod:number,blocked?:Obstacle){
  const n=f.length>=8?Math.floor(f.length/3.14):1,step=f.length/n
  const w=Math.min(step-.28,2.87)
  for(let i=0;i<n;i++){
    const u=(i+.5)*step,x=f.x+u*f.u,z=f.z+u*f.v
    if(blocked?.(x-1.55*f.v,z+1.55*f.u,1.02))continue
    const y=height(x,z)-.04,h=Math.min(2.28,top-y-.12)
    if(h<1.83)continue
    const seed=id+17*i,paint=paints[seed%paints.length]
    f.box(u,y,w+.13,h+.07,.064,.08,0x343535)
    for(const s of [-1,1]){
      const a=u+s*w*.25
      f.panel(a,y,w*.5-.029,h,.071,paint)
      if(lod)continue
      f.panel(a,y,w*.5-.03,.118,.075,0x714f3e)
      for(let j=0;j<5;j++){
        const t=(seed*(j+3)%19)/19
        f.panel(a+(j-2)*.21,y+.115,.032+t*.07,.017+t*.12,.077,0x76523e)
      }
      for(const v of [.33,h-.45])f.box(u+s*w*.49,y+v,.068,.18,.103,.052,0x48433c)
      f.box(u+s*.047,y+.92,.079,.14,.099,.055,0x443f37)
      if(seed%3===0)for(let j=-2;j<=2;j++)f.box(a+j*.24,y+.14,.024,h-.19,.086,.025,0x525450)
    }
    if(!lod){
      f.box(u,y+h+.064,w+.31,.063,.244,.26,0x514c45)
      f.box(u,y+.85,.102,.12,.142,.055,0x1f2424)
      for(let j=0;j<4;j++)f.panel(u-w*.32,y+h-.24+j*.043,.29,.024,.081,0x292b29)
    }
  }
}

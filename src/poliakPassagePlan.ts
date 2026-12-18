import type {Building,City,Point} from './types.ts'

// A bridge over open ground has two non-parallel wall lines. Unlike a
// through-building road, neither of the existing footprints needs cutting.
export type PoliakPassage={front:[Point,Point],rear:[Point,Point]}
export const poliakPassages=new WeakMap<Building,PoliakPassage>()
export const jamb=.41
const delta=([x,z]:Point,[u,v]:Point):Point=>[x-u,z-v]
const cross=([x,z]:Point,[u,v]:Point)=>x*v-z*u
const dot=([x,z]:Point,[u,v]:Point)=>x*u+z*v
const along=([x,z]:Point,[u,v]:Point,t:number):Point=>[x+u*t,z+v*t]

export function indexPoliakPassage(city:City){
  const wing=city.buildings.find(b=>b.id===91461846)
  if(!wing)return
  // A clipped extract or changed outline must not keep a dangling span or
  // invisible supports. The wing owns it even if the tower streams out.
  poliakPassages.delete(wing)
  const tower=city.buildings.find(b=>b.id===92417267)
  if(wing.p.length!==6||tower?.p.length!==15)return
  const [,a,b,c]=wing.p,[p,q]=tower.p
  const wall=delta(q,p),street=delta(a,b),end=delta(c,b)
  // Continue the 173 cornice to 171А. Only its street end is visible in
  // the 2015 photo. Project the rear tower corner onto the opposite jamb.
  const t=cross(delta(b,p),street)/cross(wall,street)
  const s=dot(delta(p,b),end)/dot(end,end)
  if(!(t>0&&t<1&&s>0&&s<1))return
  const start=along(p,wall,t),back=along(b,end,s)
  const lengths=[delta(start,b),delta(back,p),delta(start,p),delta(back,b)].map(d=>Math.hypot(...d))
  if(lengths.some((n,i)=>i<2?n<3||n>5:n<1||n>4))return
  poliakPassages.set(wing,{front:[start,b],rear:[back,p]})
}

export function passagePiers(arch:PoliakPassage,line:(a:Point,b:Point,r:number)=>void){
  function centre([a,b]:[Point,Point],i:number){
    const v=delta(b,a),d=.5*jamb/Math.hypot(...v)
    return along(a,v,i?1-d:d)
  }
  // The two oriented faces have opposite winding. Connect like jambs.
  for(const i of [0,1])line(centre(arch.front,i),centre(arch.rear,1-i),jamb/2)
}

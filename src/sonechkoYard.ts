import {detailFrame} from './detailPlay.ts'
import type {Cell,World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import {sonechkoCourt,sonechkoShelter} from './sonechkoPlan.ts'

export function sonechkoYard(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  if(c.i!==18||c.j!==12||!w.campus.courts.includes(sonechkoCourt))return
  const angle=-2.46,[x,z]=sonechkoShelter,cos=Math.cos(angle),sin=Math.sin(angle)
  const {block,ground,stripe}=detailFrame(batch,sonechkoShelter,angle,w.height)
  const reserve=(u:number,v:number,r:number)=>blocks.push([x+cos*u-sin*v,z+sin*u+cos*v,r])
  const blue=0x414d8a,frame=0x456e62
  const depth=2.75,half=2.78
  // Keep the back, bench and four posts solid even after the near cell
  // is replaced by its mid-distance mesh. The two front bays stay clear.
  block([0,2.35,0],5.95,.14,3.23,0x5e7770)
  block([0,1.12,-depth/2],5.64,2.19,.115,blue)
  block([0,.46,-1.08],4.95,.10,.51,0x525984)
  for(const u of [-2,-.65,.65,2]){
    const y=ground(u,-1.1)
    block([u,(.42+y)/2,-1.14],.105,.42-y,.31,frame)
  }
  for(const u of [-half,half])for(const v of [-depth/2,depth/2]){
    const y=ground(u,v)
    block([u,(2.34+y)/2,v],.081,2.34-y,.081,frame)
    reserve(u,v,.128)
  }
  for(let i=-8;i<=8;i++)reserve(i*.31,-1.24,.258)
  for(const u of [-half,half]){
    block([u,.59,-.04],.072,1.14,2.66,frame)
    for(let i=-3;i<=3;i++){
      const v=i*.36
      if(lod<2)block([u,.65,v],.053,.92,.05,frame)
      reserve(u,v,.21)
    }
  }
  if(lod===2)return
  for(let i=-7;i<=7;i++)block([i*.39,2.439,0],.037,.041,3.19,0x70837a)
  if(lod===0)for(const u of [-1.82,-.91,0,.91,1.82])for(const v of [1.74,2.28,2.82]){
    if(Math.round((u+v)*10)%3)continue
    const h=ground(u,v)+.035
    stripe([u-.21,h,v],[u+.21,h,v],.425,0xa97869)
  }
}

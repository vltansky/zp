import {random} from '../geography.ts'
import type {Point} from '../types.ts'

interface Stone {
  x:number;z:number;yaw:number;length:number;width:number;height:number;tint:number;major:boolean
}

export function lipStones(p:Point[],lod:number){
  const stones:Stone[]=[]
  const [a,b]=p[0],[u,v]=p[p.length-1]
  // Each arc bows into the river. Use its chord so adjacent splits share
  // a strike even where the contour turns back between the slabs.
  const [mx,mz]=p[Math.floor(p.length/2)]
  const side=Math.sign((u-a)*(mz-b)-(v-b)*(mx-a))
  const scale=side/Math.hypot(u-a,v-b)
  const nx=(b-v)*scale,nz=(u-a)*scale
  const spacing=random(Math.round(a*971+b*173))
  for(let i=2+Math.floor(spacing()*3);i<p.length-2;i+=4+Math.floor(spacing()*5)){
    const [x,z]=p[i]
    // Independent streams keep the large plates fixed across LODs and tile seams.
    const rng=random(Math.round(x*1813-z*719))
    const yaw=Math.atan2(-nz,nx)+.95*(rng()-.5)
    const length=.84+.96*rng(),width=.51+.56*rng(),height=.15+.15*rng()
    const tint=.68+.37*rng()
    const push=.08+.45*rng(),slide=rng()-.5
    const cx=x+nx*push-nz*slide,cz=z+nz*push+nx*slide
    stones.push({x:cx,z:cz,yaw,length,width,height,tint,major:true})
    if(lod>0)continue
    const sign=rng()<.5?-1:1
    const count=1+Math.floor(3*rng())
    for(let j=0;j<count;j++){
      const along=j===2?length*.74:(rng()-.62)*.87
      const across=j===2?.2:sign*(j?-1:1)*width*(.56+.45*rng())
      const size=j===2?.31:.4+.39*rng()
      stones.push({x:cx+along*Math.cos(yaw)+across*Math.sin(yaw),
        z:cz-along*Math.sin(yaw)+across*Math.cos(yaw),yaw:yaw+.43*(rng()-.5),
        length:length*size,width:width*size,height:height*size,tint:tint*(.76+.21*rng()),major:false})
    }
  }
  return stones
}

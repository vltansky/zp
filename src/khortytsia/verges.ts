import {random,type Cell,type World} from '../geography.ts'
import {terrainY} from '../lawnField.ts'
import {islandTrail} from './trails.ts'

// Seed each segment independently. A verge can straddle two streaming
// pages, so both generate the cluster and only the root's owner keeps it.
export function* trailVerges(w:World,c:Cell,inside:(x:number,z:number)=>boolean,
  plant:(x:number,z:number,size:number,angle:number)=>void){
  const mineral=c.stone
  const stone=mineral?(i:number)=>mineral[i]:undefined
  let attempts=0
  for(const {a,b,len,start,r} of c.edges){
    if(!len||!islandTrail(r)||r.bridge)continue
    const rand=random(r.id^Math.round(start*1117))
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(let t=rand()*5;t<len;t+=2+rand()*6){
      const d=(1.7+rand()**2*4)*(rand()<.5?-1:1)
      const u=a[0]+t*dx-d*dz,v=a[1]+t*dz+d*dx
      const h=.63+rand()*.91
      for(let k=0;k<8;k++){
        if(++attempts%64===0)yield
        const x=u+rand()*2.8-1.4,z=v+rand()*2.8-1.4
        const size=h*(.47+rand()*.86),angle=rand()*Math.PI
        if(!inside(x,z)||w.wet(x,z)||w.wall(x,z,.4))continue
        if(stone&&terrainY(x-c.i*128,z-c.j*128,32,stone)>146)continue
        plant(x,z,size,angle)
      }
    }
  }
}

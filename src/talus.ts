import type {World,Cell} from './geography.ts'

export type Boulder={x:number;z:number;y:number;r:number;height:number;angle:number;shade:number}

// The geological survey identifies the faces. Loose stones and fractures
// are estimates. Use the same candidates in each LOD and in both workers.
export function talus(w:World,cell:Cell,random:()=>number,emit:(a:Boulder)=>void){
  const stone=cell.stone!
  for(let k=0;k<1024;k++){
    const i=k%32,j=k>>5
    if(stone[j*33+i]<150)continue
    const x=cell.i*128+(i+random())*4,z=cell.j*128+(j+random())*4
    const dx=w.height(x+1,z)-w.height(x-1,z),dz=w.height(x,z+1)-w.height(x,z-1)
    const rise=Math.hypot(dx,dz)/2
    if(w.wet(x,z)||w.pierAt(x,z))continue
    const ledge=rise>.48,edge=w.wet(x+4,z)||w.wet(x-4,z)||w.wet(x,z+4)||w.wet(x,z-4)
    if(!ledge&&!edge&&random()>.12)continue
    const r=ledge?.30+random()*.85:edge?.14+random()**2*.74:.11+random()*.34
    const {edge:road,d}=w.street(x,z)
    if((road&&d<road.r.w/2+r+2)||w.near(x,z).walls.length&&w.wall(x,z,r+.75))continue
    const y=w.height(x,z)
    emit({x,z,y,r,height:r*(ledge?1.05+random()*.61:.57+random()*.34),
      angle:Math.atan2(dx,dz)+random()*.51-.25,shade:.59+random()*.7})
  }
}

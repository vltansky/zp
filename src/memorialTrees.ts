import {distance,nearest,size,type Cell,type World} from './geography.ts'
import {parkWalks} from './parkWalks.ts'
import {nearStem} from './stemClearance.ts'
import type {Batch,Blocker} from './street.ts'

interface Sapling {x:number;z:number;side:number;h:number}
const cache=new WeakMap<World,Map<Cell,Sapling[]>>()

// OSM way 1531883636 supplies the strip, not individual trunks. Sample
// both sides across page boundaries before selecting the documented count.
export function memorialTrees(w:World,c:Cell){
  // Skip worlds outside the Tarasov strip before computing its fixtures.
  if((c.i+1)*size<1648||c.i*size>1716||(c.j+1)*size<643||c.j*size>720)return []
  let rows=cache.get(w)
  if(!rows){
    rows=new Map()
    const options:Sapling[]=[]
    for(const side of [-1,1])for(let i=0;i<24;i++){
      const d=2.8+i*3.72
      const x=1652.4+.64*d+side*2.65*.768,z=716.8-.768*d+side*2.65*.64
      const cell=w.near(x,z)
      if(w.wall(x,z,1)||w.wet(x,z)||nearStem(w,x,z,1.8))continue
      if(cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<=e.r.w/2+1))continue
      if(parkWalks(w,cell).some(f=>Math.hypot(x-f.x,z-f.z)<2.15))continue
      options.push({x,z,side,h:2.6+(i*7%5)*.16})
    }
    const count=Math.min(options.length,30)
    for(let i=0;i<count;i++){
      const t=options[Math.floor((i+.5)*options.length/count)]
      const owner=w.near(t.x,t.z)
      const group=rows.get(owner)??[]
      group.push(t)
      rows.set(owner,group)
    }
    cache.set(w,rows)
  }
  return rows.get(c)??[]
}

// No fabricated names or functional QR codes on the small plaques.
export function dedication(batch:Batch,blocks:Blocker[],t:Sapling,y:number){
  const {x,z,side}=t
  // Local +Z looks out from each trunk to its side of the strip.
  // Keep the attachment points on the local X axis when the row changes.
  const dx=side*.768,dz=side*.64
  const a=Math.atan2(dx,dz),u=x+dx*.54,v=z+dz*.54
  batch.block(u,y+.38,v,.04,.83,.04,0x393d39,a)
  batch.block(u,y+.78,v,.42,.27,.044,0x333938,a)
  batch.block(u,y+.78,v,.376,.226,.049,0x796243,a)
  batch.block(u,y+.78,v,.348,.202,.054,0x313735,a)
  for(const [dy,width] of [[.038,.215],[-.005,.155],[-.047,.19]]){
    batch.block(u,y+.78+dy,v,width,.011,.06,0xbfa77d,a)
  }
  for(const sign of [-1,1]){
    batch.block(u+sign*.158*dz,y+.85,v-sign*.158*dx,.016,.016,.064,0xc2ad87,a)
  }
  batch.block(x,y+1.36,z,.109,.076,.109,0x255bb5,a)
  batch.block(x,y+1.29,z,.109,.066,.109,0xf5c236,a)
  for(const sign of [-1,1]){
    batch.block(x+sign*.07,y+1.15,z,.048,.36,.023,sign<0?0x255bb5:0xf5c236,a)
  }
  blocks.push([x,z,.07],[u,v,.055])
}

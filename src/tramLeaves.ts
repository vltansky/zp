import * as T from 'three'
import type {Pool,Stage} from './busFleet.ts'
import {Fittings} from './carFittings.ts'
import {tramDoors} from './trams.ts'

// The outside shells include closed doors. For the occupied car reuse
// the original vertex buffers, omitting the leaves from the index only.
// T3 uses glTF axes (-Z forward), T6 is built with +X forward.
export function doorOpenings(g:T.BufferGeometry,t6:boolean){
  const p=g.getAttribute('position'),index=g.index,count=index?.count??p.count
  const keep:number[]=[]
  for(let i=0;i<count;i+=3){
    const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
    const along=t6?x:-z,side=t6?z:x
    if(side>1.1&&y>.83&&y<(t6?2.54:2.42)&&tramDoors.some(d=>Math.abs(along-d)<.595))continue
    keep.push(a,b,c)
  }
  if(keep.length===count)return g
  const shell=new T.BufferGeometry().setIndex(keep)
  for(const [name,attr] of Object.entries(g.attributes))if(name!=='carWear')shell.setAttribute(name,attr)
  return shell
}

export function tramLeaves(pool:Pool,stage:Stage){
  const frame=new Fittings()
  for(const side of [-1,1])frame.box('white',side*.129,1.7,0,.042,1.71,.038)
  for(const y of [.924,1.5,2.449])frame.box('white',0,y,0,.217,y===1.5?.065:.16,.038)
  const leaf=pool(frame.geometry(),new T.MeshStandardMaterial({vertexColors:true}),12,false,true)
  const local=new T.Matrix4(),paint=new T.Color()
  return (pose:T.Matrix4,door:number,t6:boolean,blue:boolean)=>{
    const angle=door*1.46,half=.15*Math.cos(angle),z=1.195-.15*Math.sin(angle)
    paint.setHex(blue?0x184379:t6?0xe2d9c6:0x393533)
    // Two hinged pairs fold inwards. The middle hinge moves twice
    // as far into the car as the centre of either leaf.
    for(const x of tramDoors)for(const side of [-1,1])for(let i=0;i<2;i++){
      local.makeRotationY((i?side:-side)*angle).setPosition(x+side*(.6-(2*i+1)*half),0,z)
      stage(leaf,local.premultiply(pose),paint)
    }
  }
}

import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {arcade,depth,drives,half,height,lintel,pier,plan,porch} from './entrances/istorychnaArcade.ts'
import type {Place} from './place.ts'

const stone=0xd8c9b4,brick=0x9f6250,plinth=0x894f45,trim=0x78685b
export const place:Place={name:'istorychna-arcade',buildings:[[arcade,{facade({b,building,top,bottom,elevation,lod}){
  const p=building.p
  if(p.length!==4||building.levels!==1||building.height!==height)return false
  const f=new Face(p[2],p[1],b),{bays,posts,at,length}=plan(p)
  const ceiling=top-lintel
  // The slab bridges both drives. Draw its underside as well as the fascia.
  f.box(length/2,ceiling,length,lintel,0,depth,stone,true)
  f.box(length/2,top-.1,length+.08,.11,.07,.18,trim,true)
  for(const x of posts){
    f.box(x,bottom,pier,top-bottom,.05,pier,stone,true)
    f.box(x,bottom,pier+.03,ceiling-bottom-1.73,.07,pier+.04,plinth,true)
    if(!lod)f.panel(x,ceiling-1.73,.09,top-ceiling+1.73,.065,brick)
  }
  for(const [l,r] of [[0,drives[0]-half],[drives[0]+half,drives[1]-half],[drives[1]+half,length]]){
    const x=(l+r)/2
    f.box(x,bottom,r-l,ceiling-bottom,-porch,depth-porch,brick,true)
    f.panel(x,bottom,r-l,ceiling-bottom,-porch+.01,brick,b.brick,3,.65)
  }
  // Shallow segmental arches in front of a recessed brick wall.
  const wall=new Face(at(0,porch),at(length,porch),b)
  for(const [i,[l,r]] of bays.entries()){
    const x=(l+r)/2,w=r-l,n=lod===2?3:8
    const arch=(i:number)=>ceiling-.88+1.88*(i/n)*(1-i/n)
    for(let i=0;i<n;i++){
      const a=l+w*i/n,c=l+w*(i+1)/n,h=arch(i),k=arch(i+1)
      f.poly([a,h,0],[c,k,0],[c,ceiling,0],[a,ceiling,0],stone)
      f.poly([a,h,-pier],[c,k,-pier],[c,k,0],[a,h,0],trim)
      if(!lod)f.poly([a,h,.012],[c,k,.012],[c,k+.09,.012],[a,h+.09,.012],brick)
    }
    const y=elevation(...at(x,porch))
    f.panel(x,y-.38,w,.56,-porch+.03,plinth)
    if(i===2||i===3)continue // Two blind bays south of the southern drive.
    if(i===4){
      // The glazed door faces the street from behind the first arch.
      wall.panel(x,y-.08,1.55,2.68,.042,stone)
      wall.panel(x,y,1.39,2.5,.052,trim)
      for(const side of [-1,1])wall.pane(x+.32*side,y+.35,.57,1.64,.068,3,0x5c675f)
      wall.pane(x,y+2.07,1.22,.35,.068,5,0x5c675f)
      if(!lod)markDoor(wall,'door',x,y)
      continue
    }
    const count=lod===2?1:2,step=1.9/count
    f.panel(x,y+.72,2.08,1.85,-porch+.04,stone)
    for(let j=0;j<count;j++)f.pane(x+step*(j-(count-1)/2),y+.81,step-.08,1.66,-porch+.06,3,0x647579)
  }
  return true
}}]]}

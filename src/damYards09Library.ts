import {fanatskaLibrary,fanatskaLibraryStair,libraryFacade} from './damYards09LibraryPlan.ts'
import {floorAboveStairToe,riser} from './entrances.ts'
import {steps} from './facades.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

const sill=0xc6bdb1,base=0x7b7776,roof=0x6d6e73

function frame(f:Face,x:number,y:number,width:number,height:number,lod:number){
  f.panel(x,y,width,height,.022,0x414441)
  f.pane(x,y+.045,width-.09,height-.09,.033,6,0xaca394)
  f.box(x,y-.05,width+.08,.071,.099,.088,sill)
  const mullion=lod===2?.063:.042
  const bars=lod===2?[0]:[-width*.29,0,width*.29]
  for(const offset of bars)f.box(x+offset,y,mullion,height,.077,.036,sill)
  if(lod===0){
    f.box(x,y+height*.51,width,.028,.082,.045,0x736966)
    for(const side of [-1,1])for(const tip of [.16,height-.18]){
      const edge=x+width*.46*side,middle=y+height*.5
      f.poly([edge,middle,.085],[x,y+tip,.085],[x,y+tip+.028,.085],[edge,middle+.028,.085],0x726966)
    }
  }
}

export function drawFanatskaLibrary(b:Batches,p:Point[],y:number,bottom:number,height:Elevation,lod:number){
  const front=new Face(p[2],p[1],b),length=front.length
  const eave=y+3.64,roundEave=y+3.24
  const local=([x,z]:Point,h:number):Vertex=>{
    const dx=x-front.x,dz=z-front.z
    return [dx*front.u+dz*front.v,h,dz*front.u-dx*front.v]
  }
  for(let edge=0;edge<p.length;edge++){
    const arc=edge>=2&&edge<=6
    const f=new Face(p[(edge+1)%p.length],p[edge],b),width=f.length
    const top=arc?roundEave:eave
    f.panel(width/2,bottom,width,y+.20-bottom,.013,base,b.stucco)
    f.panel(width/2,y+.20,width,top-y-.20,0,libraryFacade,b.stucco,3.64,.76)
    f.box(width/2,top-.048,width,.12,.17,.23,0x65636a)
    if(arc){
      // Pair the windows on each chord so the painted sill stays continuous round the end.
      for(const u of [.25,.75])frame(f,width*u,y+1.12,width/2-.024,1.36,lod)
    }else if(edge===1){
      const at=fanatskaLibraryStair.center*width
      for(const u of [.21,.43])frame(f,width*u,y+1.06,1.96,1.40,lod)
      const x=f.x+at*f.u,z=f.z+at*f.v
      const floor=floorAboveStairToe(x,z,f.u,f.v,height,fanatskaLibraryStair)
      steps(f,fanatskaLibrary,floor-fanatskaLibraryStair.rise,0xb09b84)
      f.panel(at,floor,1.42,1.98,.047,0x38302f)
      f.box(at-.52,floor+.84,.075,.04,.082,.042,0x887b65)
      f.box(at,floor+2.20,2.62,.20,.79,.86,0x8c4c46,true)
      f.text('БІБЛІОТЕКА',at,floor+2.235,.129,.795,0xe6dacc)
      if(lod<2)for(const sign of [-1,1]){
        const a=at+sign*.93,c=at+sign*1.86
        f.poly([a,floor+.87,.066],[c,floor+.56,.066],[c,floor+.60,.066],[a,floor+.91,.066],0x716b63)
      }
    }else if(edge===0||edge===9){
      const count=edge===0?5:4
      for(let i=0;i<count;i++)frame(f,width*(i+.5)/count,y+1.04,1.23,1.49,lod)
    }
  }
  // Close the rectangular roof and the lower metal fan separately. The
  // common chord sits under the higher eave of the entrance volume.
  const [a,c]=[[0,-.15],[length+.15,-.15]]
  const point=([u,v]:number[],h:number):Vertex=>[u,h,v]
  const upper=eave+.36
  const r:Vertex=[-.09,upper,-5.35],s:Vertex=[length+.15,upper,-6.50]
  const rear=(u:number,v:number):Vertex=>[u,upper+(v+5.35+1.15*u/length)*.05,v]
  const shortEave=rear(0,-10.45),longEave=rear(length+.15,-13.08)
  const notch=3.85
  const ridgeBreak:Vertex=[notch,upper,-5.35-1.15*notch/length]
  front.poly(point(a,eave),point(c,eave),s,r,roof)
  front.poly(longEave,rear(notch,-13.08),ridgeBreak,s,roof,.80)
  front.poly(rear(notch,-10.45),shortEave,r,ridgeBreak,roof,.80)
  front.poly(point(a,eave),r,shortEave,shortEave,roof,.75)
  front.poly(point(c,eave),longEave,s,s,roof,.81)
  front.poly([0,roundEave,-10.45],[0,roundEave,0],[0,eave,0],shortEave,libraryFacade)
  const peak:Vertex=[-.40,y+5.17,-5.30]
  for(let edge=2;edge<=6;edge++){
    const left=local(p[edge+1],roundEave),right=local(p[edge],roundEave)
    left[0]-=.18;right[0]-=.18
    const mid:Vertex=[(left[0]+right[0])/2,roundEave,(left[2]+right[2])/2]
    front.poly(left,mid,peak,peak,roof,edge%2?.92:1)
    front.poly(mid,right,peak,peak,roof,edge%2?1:.94)
  }
  const northJoin=local(p[2],roundEave),southJoin=local(p[7],roundEave)
  northJoin[0]-=.18;southJoin[0]-=.18
  front.poly(point(a,eave),shortEave,peak,peak,roof,.88)
  front.poly(point(a,eave),peak,northJoin,northJoin,roof,.88)
  front.poly(shortEave,southJoin,peak,peak,roof,.84)
}

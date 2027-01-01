import {markDoor} from '../doorways.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {leaf} from '../climbers.ts'
import type {Elevation} from '../types.ts'
import {Face,hash,type Vertex} from '../masonry.ts'
import {bay,beds,house,stair} from './entrances/travelSich.ts'
import type {Place} from './place.ts'

const frame=0x54392e,wood=0x6d4635,stone=0x554d48,steel=0xbbbebc

function approach(f:Face,x:number,elevation:Elevation,lod:number){
  const ground=(u:number,d:number)=>elevation(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  const point=(u:number,d:number):Vertex=>[u,ground(u,d)+.034,d]
  const left=x-1.86,right=x+1.86
  for(let d=4.6;d<9;d+=1){
    f.poly(point(left,d+1),point(right,d+1),point(right,d),point(left,d),0xb5ada1)
  }
  for(const [offset,d,w,depth] of beds){
    const u=x+offset,y=ground(u,d)
    f.box(u,y-.21,w,.52,d+depth/2,depth,stone,true)
    f.box(u,y+.31,w-.18,.025,d+depth/2-.09,depth-.18,0x6e4831,true)
    if(lod===2)continue
    for(let i=0;i<(lod?42:104);i++){
      const a=i*2.39996,r=.58*Math.sqrt(hash(i+77))
      const z=d+r*Math.sin(a),s=u+1.14*(i%3-1)+r*Math.cos(a)
      const h=y+.39+.36*(1-r)+hash(i+3)*.12
      leaf(f,[s,h,z],.28,.46,a,a*.7,[0x57742b,0x788734,0x405523][i%3],.35)
    }
  }
}

function steps(f:Face,x:number,y:number,lod:number){
  const {landing,width,count}=stair
  for(let i=0;i<count;i++){
    const d=landing+i*tread,h=y-riser*i
    f.box(x,h-1.6,width,1.6,d,i?tread:d,stone,true)
    if(lod<2)f.box(x,h-.045,width,.045,d+.016,.11,0x92877f,true)
  }
  const last=landing+(count-1)*tread,drop=riser*(count-1)
  for(const side of [-1,1]){
    const a=x+side*width/2
    for(const d of [bay.depth,landing,last]){
      f.box(a,y-(d>landing?drop:0),.059,.96,d,.059,steel,true)
    }
    for(const h of lod===2?[.94]:[.34,.65,.94]){
      f.box(a,y+h,.057,.055,landing,landing-bay.depth,steel,true)
      const start=y+h,end=start-drop
      f.poly([a,start,landing],[a,end,last],[a,end+.055,last],[a,start+.055,landing],steel)
      f.poly([a,start+.055,landing],[a,end+.055,last],[a,end,last],[a,start,landing],steel)
    }
  }
}

// The street bay projects past the original wall. The stair axis, both
// returns and the interactive door share the frame at the edge of the glass.
export const place:Place={name:'travel-sich',buildings:[[house,{
  facade({building:{p},b,elevation,lod}){
    if(p.length!==4)return false
    const f=new Face(p[1],p[0],b),x=f.length*stair.center
    const y=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,elevation,stair)
    const {depth,width}=bay
    f.box(x,y-1.5,width,1.5,depth,depth,stone,true)
    f.box(x,y,width,2.26,depth-.05,depth,frame,true)
    f.box(x,y+2.22,width+.12,.57,depth+.12,depth+.15,frame,true)
    f.box(x,y+2.79,width+.24,.09,depth+.18,depth+.24,stone,true)
    f.text('TRAVEL SICH',x,y+2.24,.53,depth+.14,0xffe3ac,true)
    const point=(s:number,d:number):[number,number]=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
    const front=new Face(point(x-width/2,depth),point(x+width/2,depth),b)
    const pane=(wall:Face,u:number,w:number)=>wall.pane(u,y+.1,w,2.02,.01,3,0x8d999b)
    for(const side of [-1,1]){
      const a=x+side*width/2
      const end=new Face(point(a,side<0?0:depth),point(a,side<0?depth:0),b)
      for(const t of [.25,.75])pane(end,t*depth,depth/2-.09)
      const span=(width/2-.95)/5
      for(let j=0;j<5;j++){
        const u=width/2+side*(.95+(j+.5)*span)
        pane(front,u,span-.092)
        if(!lod)front.box(u,y+.1,span-.09,.063,.08,.1,wood,true)
      }
      const u=width/2+side*.43
      front.box(u,y,.85,2.21,.05,.13,wood,true)
      front.pane(u,y+.13,.66,1.94,.07,4,0x6d7470)
      if(!lod)front.box(width/2+side*.117,y+.77,.042,.64,.15,.094,steel,true)
    }
    if(!lod)markDoor(front,'shop',width/2,y,{name:'TRAVEL SICH'})
    steps(f,x,y,lod)
    approach(f,x,elevation,lod)
    return false
  }
}]]}

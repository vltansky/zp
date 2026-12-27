import {Face,type Vertex} from '../masonry.ts'
import {pair,tableTop} from '../cafeTable.ts'
import {riser,tread} from '../stairDimensions.ts'
import {tribuna,centre,front,half,opening,level,row,tables} from './entrances/tribuna.ts'
import type {Place} from './place.ts'

const wood=0x69432c,edge=0x493022,turf=0x448445,metal=0x25231f,linen=0xf8f6ee

// White panels with a black centre and five dark patches around the rim.
function football(f:Face,x:number,y:number){
  const point=(i:number,r:number,d:number):Vertex=>
    [x+r*Math.sin(i*Math.PI/5),y+r*Math.cos(i*Math.PI/5),front+d]
  for(let i=0;i<10;i++){
    const a=point(i,.115,0),b=point(i+1,.115,0)
    f.poly(a,b,point(i+1,.051,.103),point(i,.051,.103),i%2?linen:0x191a20)
    f.poly(b,a,point(i,.01,-.104),point(i+1,.01,-.104),linen)
  }
  f.box(x,y-.039,.079,.078,front+.105,.018,metal,true)
}

function parasol(f:Face,x:number,y:number,open:boolean,near:boolean){
  const d=row-.42,r=open?1.34:.17,low=y+(open?2.19:1.03)
  f.box(x,y,.061,2.74,d+.03,.061,linen,true)
  const corner=(i:number,h:number):Vertex=>[x+Math.cos(i*Math.PI/4)*r,h,d+Math.sin(i*Math.PI/4)*r]
  const peak:Vertex=[x,y+2.79,d]
  for(let i=0;i<8;i++){
    const a=corner(i,low),b=corner(i+1,low)
    f.poly(b,a,peak,peak,i%2?0xf3f1e8:linen)
    f.poly(a,b,peak,peak,0xb3ada2)
    if(open)f.poly(corner(i+1,low-.16),corner(i,low-.16),a,b,linen)
  }
  if(!open){
    f.box(x,y+1.52,.33,.066,d+.166,.332,0xa9a69e,true)
  }else if(near){
    for(const side of [-1,1]){
      const a=corner(side<0?3:2,low),b=corner(side<0?2:1,low)
      const wall=new Face([f.x+a[0]*f.u-a[2]*f.v,f.z+a[0]*f.v+a[2]*f.u],
        [f.x+b[0]*f.u-b[2]*f.v,f.z+b[0]*f.v+b[2]*f.u],f.batches)
      wall.text('GUINNESS',wall.length/2,low-.145,.129,.006,metal)
    }
  }
}

function furniture(f:Face,x:number,y:number,near:boolean){
  f.box(x,y,.11,tableTop,row+.055,.11,metal,true)
  f.box(x,y+tableTop-.06,pair.width,.06,row+pair.depth/2,pair.depth,wood,true)
  for(const {u,y:h} of pair.chairs){
    const m=x+u,l=m+Math.sign(u)*.215
    f.box(m,y+h-.044,.45,.044,row+.23,.46,0xb5ae85,true)
    f.box(l,y+h,.045,.416,row+.23,.46,0xa29d7c,true)
    for(const s of [-1,1]){
      const d=row+s*.217
      f.box(l,y,.03,h+.46,d+.015,.03,metal,true)
      if(!near)continue
      f.box(m-Math.sign(u)*.17,y,.03,h+.137,d+.015,.03,metal,true)
      f.box(m,y+h+.13,.47,.032,d+.022,.044,wood,true)
    }
  }
}

export const place:Place={name:'tribuna',buildings:[[tribuna,{
  facade:({building,b,elevation,lod})=>{
    const wall=new Face(building.p[0],building.p[3],b)
    const x=wall.x+centre*wall.u,z=wall.z+centre*wall.v
    const f=new Face([x,z],[x+wall.u,z+wall.v],b)
    const y=level(x,z,f.u,f.v,elevation)
    // Brick recess and the blue sign directly behind the terrace.
    f.box(0,y-.72,3.34,3.07,.55,.6,0xad815a)
    f.panel(0,y-.07,2.53,1.91,.562,0x211914)
    f.box(0,y+1.84,3.36,.68,.78,.39,0x212258)
    f.text('SPORT CAFE',0,y+2.263,.197,.79,linen,true)
    f.text('TRIBUNA',0,y+1.858,.399,.79,linen,true)
    for(const side of [-1,1]){
      f.box(side*1.28,y-.44,.17,2.28,.775,.23,0xb78b62)
      f.box(side*1.14,y,.047,.79,1.23,.047,metal,true)
      f.box(side*1.14,y+.78,.047,.047,1.23,.76,metal,true)
    }
    f.box(0,y-.93,half*2,.89,front,front-1.34,wood,true)
    f.box(0,y-.04,half*2,.04,front,front-1.34,turf,true)
    for(let i=1;i<=2;i++){
      f.box(0,y-.88,opening*2,.88-riser*i,front+i*tread,tread,edge,true)
      f.box(0,y-riser*(i+1),opening*2-.042,riser,front+i*tread+.008,tread,turf)
    }
    for(const s of [-1,1]){
      const m=s*(opening+half)/2,w=half-opening
      for(const a of [s*opening,s*half]){
        f.box(a,y,.16,.84,front+.08,.16,wood,true)
        f.box(a,y+.84,.212,.055,front+.106,.212,edge,true)
        if(!lod)football(f,a,y+1.013)
      }
      f.box(m,y+.79,w,.09,front+.09,.18,wood,true)
      f.box(s*half,y+.79,.14,.09,front,front-1.34,wood,true)
      f.box(s*half,y,.14,.81,1.53,.14,wood,true)
      f.box(m,y+.88,.96,.237,front+.13,.26,edge,true)
      f.box(m,y+1.113,.91,.076,front+.108,.216,0x80904b,true)
      if(!lod)f.text('TRIBUNA',m,y+.939,.13,front+.138,0xf3c98a)
      if(s===-1){
        f.panel(m,y+.135,w-.18,.345,front+.098,0xffd324)
        f.panel(m,y+.48,w-.18,.31,front+.098,0x1c58ae)
      }else for(const sign of [-1,1]){
        const h=sign>0?.06:.77,k=.83-h
        f.poly([opening,y+h,front],[half,y+k,front],[half,y+k+.09,front],[opening,y+h+.09,front],wood)
      }
    }
    for(const a of tables){
      parasol(f,a,y,a<0,!lod)
      if(lod<2)furniture(f,a,y,!lod)
    }
    return false
  },
}]]}

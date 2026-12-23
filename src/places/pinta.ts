import {portalOffset} from './entrances/pinta.ts'
import {leaf} from '../climbers.ts'
import {at,borders,planter} from '../pintaPlan.ts'
import type {Elevation} from '../types.ts'
import {Face,hash,type Vertex} from '../masonry.ts'
import {sobornyi169} from '../quarter16Entries.ts'
import type {Place} from './place.ts'

const ash=0x635e59,cream=0xe4d4aa,oak=0x673d26,iron=0x332e29

// Segmental heads over the paired lights and the deeper central doorway.
function arch(f:Face,x:number,y:number,r:number,h:number,d:number,color:number,steps:number){
  for(let i=0;i<steps;i++){
    const a=i*Math.PI/steps,b=(i+1)*Math.PI/steps
    const left=x-r*Math.cos(a),right=x-r*Math.cos(b)
    const l=y+h*Math.sin(a),t=y+h*Math.sin(b)
    f.poly([left,y,d],[right,y,d],[right,t,d],[left,l,d],color)
    f.poly([left,l,d+.01],[right,t,d+.01],[right,t+.063,d+.01],[left,l+.063,d+.01],iron)
  }
}

export const place:Place={name:'pinta',buildings:[[sobornyi169,{
  facade:({building,b,elevation,lod})=>{
    const garden=new Face(at(0,0),at(1,0),b)
    planting(garden,elevation,lod)
    gardenBowl(garden,elevation,lod)
    bedRail(garden,elevation,lod)
    const f=new Face(building.p[2],building.p[1],b)
    // Project the historic pub pin onto the long wall towards the avenue.
    const x=portalOffset(building.p)
    const y=elevation(f.x+f.u*x,f.z+f.v*x)
    const steps=lod===2?5:14
    // The bank occupies the first 5.85 m of this wall. Stop the left wing short of it.
    f.box(x+1.8,y-.67,17.8,3.03,.49,.52,ash)
    f.box(x+1.8,y+2.36,17.8,1.32,.49,.52,cream)
    f.box(x-4.84,y+3.46,4.72,.78,.96,.99,cream,true)
    f.box(x+6.64,y+3.46,8.32,.78,.96,.99,cream,true)
    f.box(x+1.8,y+4.24,18.1,.07,1,.99,0x9d9587)
    if(lod<2){
      // Recessed plaster between the pilasters and a weathered base course.
      f.panel(x+1.8,y+2.36,17.8,1.09,.495,cream,b.stucco,2.6)
      for(const [u,w] of [[x-4.84,4.72],[x+6.64,8.32]]){
        f.panel(u,y+3.46,w,.78,.965,cream,b.stucco,2.8)
        f.box(u,y+3.44,w,.05,1,.14,0x98876c)
        f.box(u,y-.18,w,.28,.6,.13,0x48433e)
      }
    }
    for(const side of [-1,1]){
      for(const offset of side<0?[3.32,4.94]:[3.32,4.94,6.98,8.6]){
        const u=x+side*offset
        f.box(u,y+.1,1.56,2.4,.52,.04,iron)
        f.pane(u,y+.2,1.43,2.28,.54,3,0x88775b)
        arch(f,u,y+2.48,.78,.32,.55,0x52493a,steps)
        if(lod===2)continue
        for(const dx of [-.29,.29])f.box(u+dx,y+.18,.042,2.58,.582,.05,iron)
        for(const h of [1.05,1.97,2.45])f.box(u,y+h,1.52,.052,.584,.05,iron)
        f.box(u,y+.11,1.61,.1,.66,.18,0x928777)
      }
      if(lod<2)for(const offset of side<0?[3,6]:[3,5.5,8.2,10.3]){
        f.box(x+side*offset,y+4.1,.05,.13,1.23,.3,iron)
        f.box(x+side*offset,y+4.07,.19,.12,1.28,.14,ash,true)
      }
    }
    // A blank fascia in 2016. Квітень had already closed.
    // A recessed doorway behind the two jambs and the curved soffit.
    f.box(x,y-.38,3.12,4.66,.6,.64,0xb4a182)
    for(let i=0;i<steps;i++){
      const a=i*Math.PI/steps,b=(i+1)*Math.PI/steps
      const left=x-1.56*Math.cos(a),right=x-1.56*Math.cos(b)
      const l=y+2.54+1.16*Math.sin(a),t=y+2.54+1.16*Math.sin(b)
      f.poly([left,l,1.06],[right,t,1.06],[right,y+4.28,1.06],[left,y+4.28,1.06],ash)
      f.poly([left,l,.6],[right,t,.6],[right,t,1.06],[left,l,1.06],0x847661)
    }
    f.poly([x-2.48,y+4.28,1.06],[x+2.48,y+4.28,1.06],[x,y+5.14,1.06],[x,y+5.14,1.06],ash)
    for(const side of [-1,1]){
      f.box(x+side*2.02,y-.38,.92,4.66,1.06,1.11,ash)
      const left=x+Math.min(0,2.53*side),right=left+2.53
      const l=y+(side<0?4.27:5.14),t=y+(side<0?5.14:4.27)
      f.poly([left,l,1.08],[right,t,1.08],[right,t,0],[left,l,0],0x817b71)
      f.poly([left,l,1.1],[right,t,1.1],[right,t+.09,1.1],[left,l+.09,1.1],cream)
      if(lod<2)for(let j=0;j<8;j++)f.box(x+side*2.01,y+j*.37,.9,.35,1.12,.07,0x736c63)
    }
    f.box(x,y-.1,1.48,2.08,.66,.07,oak)
    arch(f,x,y+1.98,.74,.63,.67,0x392d24,steps)
    if(lod<2)for(const side of [-1,1]){
      f.pane(x+.35*side,y+.27,.57,1.58,.68,1,0x625849)
      for(const h of [.67,1.46])f.box(x+.35*side,y+h,.58,.035,.7,.04,oak)
      f.box(x+side*.35,y+.08,.6,.16,.694,.046,0x523423)
      f.box(x+.09*side,y+.82,.034,.35,.76,.09,0xbb9454)
      const lamp=x+side*1.14
      f.box(lamp,y+.96,.28,.7,.68,.09,oak)
      arch(f,lamp,y+1.66,.14,.15,.68,oak,8)
      f.box(lamp,y+1.08,.18,.5,.76,.16,iron)
      for(const h of [1.05,1.57])f.box(x+side*1.14,y+h,.235,.052,.81,.22,iron)
      f.lightStrip(lamp,y+1.15,.13,.36,.77,0xdec294)
      f.box(lamp,y+1.14,.012,.39,.782,.017,iron)
      f.box(lamp,y+1.31,.145,.013,.782,.017,iron)
      for(const h of [.32,1.7])f.box(x+side*.69,y+h,.06,.12,.715,.041,0x99764a)
      for(const h of [.81,1.13])f.box(x+side*.09,y+h,.062,.055,.769,.1,0x8a693b)
    }
    if(!lod){
      // Fanlight muntins and a stone keystone above the recessed pair.
      f.box(x,y+1.97,1.5,.065,.706,.045,oak)
      for(let i=1;i<6;i++){
        const a=i*Math.PI/6,u=.71*Math.cos(a),h=.61*Math.sin(a)
        const dx=.02*Math.sin(a),dy=-.02*Math.cos(a)
        f.poly([x+dx,y+2+dy,.698],[x+u+dx,y+2+h+dy,.698],
          [x+u-dx,y+2+h-dy,.698],[x-dx,y+2-dy,.698],oak)
      }
      f.poly([x-.115,y+3.68,1.09],[x+.115,y+3.68,1.09],[x+.175,y+4.01,1.09],[x-.175,y+4.01,1.09],0x968878)
    }
    return false
  }
}]]}

// Groups of low foliage behind the masonry. Keep the open walk and the
// fountain sightline clear. Fewer, broader leaves carry the middle distance.
function planting(f:Face,elevation:Elevation,lod:number){
  if(lod===2)return
  const palette=[0x627434,0x879844,0x3e5d31,0x92a853,0x516b35]
  for(const [a,b,c,d] of borders){
    if(c!==d)continue
    const v=c+(c===11?.65:-.65)
    for(let j=0;j<(b-a)*2-1;j++){
      const u=a+.5+j*.5,seed=a*507+c*31+j*67
      const y=elevation(...at(u,v)),h=.53+.36*hash(seed)
      const count=lod?16:58
      for(let i=0;i<count;i++){
        const angle=i*2.39996,t=(i+.5)/count,r=.4*Math.sqrt(1-t*t)
        const size=(.16+.12*hash(seed+i+14))*(lod?1.65:1)
        const dx=r*Math.cos(angle),dz=r*Math.sin(angle)
        leaf(f,[u+dx,y+.15+(h-.15)*t,v+dz],size*.83,size,
          .35+hash(i+seed)*1.6,angle,palette[(i+seed)%palette.length],.37)
      }
    }
  }
}

// The winter photograph shows a shallow basin in the left bed. The plants
// and their summer colours are inferred. Keep all stems inside its lip.
function gardenBowl(f:Face,elevation:Elevation,lod:number){
  const {u,v,r}=planter,y=elevation(...at(u,v))
  const n=lod?16:40
  const point=(i:number,radius:number,h:number):Vertex=>
    [u+radius*Math.sin(i*2*Math.PI/n),y+h,v+radius*Math.cos(i*2*Math.PI/n)]
  const profile=[[.41,-.14],[.41,.32,0x786853],[.32,.39,0xb69f80],[.31,.46,0x857459],
    [.49,.5,0x857763],[.67,.64,0xb7a489],[.71,.76,0xc8b49a],[r,.79,0x907d65],
    [r,.85,0xd5c3a8],[r-.093,.86,0xe2cfac],[r-.12,.79,0x9b8668],[0,.795,0x493724]]
  for(let j=1;j<profile.length;j++){
    const [a,b]=profile[j-1],[radius,h,tint]=profile[j]
    for(let i=0;i<n;i++)f.poly(point(i,a,b),point(i+1,a,b),point(i+1,radius,h),point(i,radius,h),tint)
  }
  if(lod===2)return
  for(let j=0;j<(lod?62:180);j++){
    const a=j*2.39996,radius=.63*Math.sqrt(hash(j+48))
    const x=u+radius*Math.cos(a),z=v+radius*Math.sin(a)
    const h=y+.85+.13*hash(j+225)+.1*(1-radius)
    leaf(f,[x,h,z],.14,.23,a,a*.7,[0x688339,0x8b9c4a,0x465d29][j%3],.4)
    if(j%6||lod)continue
    f.box(x,y+.79,.009,h-y-.71,z,.009,0x425826,true)
    for(let k=0;k<5;k++){
      const angle=k*Math.PI*.4
      leaf(f,[x+.019*Math.cos(angle),h+.08+.019*Math.sin(angle),z],.045,.06,angle,a,j%12?0xeeb26c:0xc64535,.2)
    }
  }
}

// The right-hand bed has a row of slender iron bars above the brickwork.
function bedRail(f:Face,elevation:Elevation,lod:number){
  const v=11,grade=(x:number)=>elevation(...at(x,v))
  for(const x of [9,11.5,14]){
    const y=grade(x)
    f.box(x,y+.36,.33,.72,v+.17,.34,0xb59564,true)
    f.box(x,y+1.08,.39,.066,v+.2,.4,0xd4bd94,true)
    if(!lod)for(let j=0;j<6;j++)f.box(x,y+.47+.1*j,.34,.009,v+.175,.35,0x90754f,true)
  }
  for(const start of [9,11.5]){
    const a=start+.155,b=start+2.345
    for(const h of [.55,1.03]){
      const p=(x:number,y:number,d:number):Vertex=>[x,grade(x)+h+y,v+d]
      f.poly(p(a,0,.03),p(b,0,.03),p(b,.04,.03),p(a,.04,.03),iron)
      f.poly(p(b,0,-.03),p(a,0,-.03),p(a,.04,-.03),p(b,.04,-.03),iron)
      f.poly(p(a,.04,.03),p(b,.04,.03),p(b,.04,-.03),p(a,.04,-.03),ash)
    }
    for(let i=1;i<14;i++){
      const x=a+(b-a)*i/14,y=grade(x)
      f.box(x,y+.46,.026,.592,v+.013,.026,iron,true)
      if(!lod)for(const h of [.59,.96])f.box(x,y+h,.043,.043,v+.022,.044,0x72614b,true)
    }
  }
}

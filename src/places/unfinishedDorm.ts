import {drum,drumId,lowWingId,tallWingId,wings} from '../centre/plan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

// Carcass of the dormitory by the circus tram loop, never finished. The floor
// count, the round corner and the fence come from the August 2016 panorama. Which bays
// are bricked up is only counted there on the south side, the rest is estimated.
type Draw=(b:Batches,building:Building,elevation:Elevation,lod:number)=>void
const slab=0x827f78,column=0x8b8880,block=0x98958c,inside=0x605e59,rust=0x8a5236,{storey}=drum
const mix=(a:number,b:number,c=0)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5;return v-Math.floor(v)}

function shape(p:Point[],elevation:Elevation,b:Batches){
  const h=p.map(q=>elevation(...q))
  return {fs:p.map((q,i)=>new Face(q,p[(i+1)%p.length],b)),low:Math.min(...h)-.4,y:Math.max(...h)+.1}
}
/** Bay of grey block between two columns, seen from both sides. */
function wall(b:Batches,f:Face,x:number,w:number,y:number,h:number){
  f.panel(x,y,w,h,-.1,block,b.brick,2.2)
  f.poly([x+w/2,y,-.32],[x-w/2,y,-.32],[x-w/2,y+h,-.32],[x+w/2,y+h,-.32],inside)
  f.poly([x-w/2,y+h,-.1],[x+w/2,y+h,-.1],[x+w/2,y+h,-.32],[x-w/2,y+h,-.32],slab)
}
function bay(b:Batches,f:Face,x:number,w:number,y:number,kind:number,lod:number){
  const h=storey-.24
  if(kind<.3)return
  if(kind<.55)return wall(b,f,x,w,y,.95)
  if(kind<.8&&w>1.6){
    // Block wall with an opening left for a window.
    const gap=Math.min(1.7,w*.5),s=(w-gap)/2
    wall(b,f,x-(gap+s)/2,s,y,h);wall(b,f,x+(gap+s)/2,s,y,h)
    if(lod<2){wall(b,f,x,gap,y,.9);f.box(x,y+2.35,gap+.3,.3,-.06,.2,slab)}
    return
  }
  wall(b,f,x,w,y,h)
}

const round:Draw=(b,building,elevation,lod)=>{
  const {fs,low,y}=shape(building.p,elevation,b),r=drum.radius*Math.cos(Math.PI/drum.sides)
  for(const [i,f] of fs.entries()){
    const L=f.length,m=L/2
    f.panel(m,low,L,y-low,0,slab)
    for(let k=0;k<=drum.floors;k++){
      const t=y+k*storey
      f.panel(m,t-.24,L,.24,0,slab)
      f.poly([0,t,0],[L,t,0],[m,t,-r],[m,t,-r],k===drum.floors?0x8b8982:inside)
      if(k)f.poly([m,t-.24,-r],[m,t-.24,-r],[L,t-.24,0],[0,t-.24,0],0x8f8d86,.55)
      if(k===drum.floors)continue
      if(i%2===0||!lod)f.box(i%2?m:.02,t,.4,storey-.24,-.35,.4,column,true)
      // The drum stands open: low parapets, some blocks on the lower floors.
      bay(b,f,m,L,t,mix(i,k)*.55+(k<2?.33:0),lod)
      // Lift and stair shaft in the middle.
      const q=.33
      f.poly([m-L*q/2,t,-r*(1-q)],[m+L*q/2,t,-r*(1-q)],[m+L*q/2,t+storey-.24,-r*(1-q)],[m-L*q/2,t+storey-.24,-r*(1-q)],inside,.8)
    }
    if(mix(i,9)>.45)wall(b,f,m,L,y+drum.floors*storey,.5+mix(i,4)*.6)
  }
}

function carcass(floors:number,step:number,filled:number,roof:(y:number,k:number)=>[from:number,to:number]):Draw{
  return (b,building,elevation,lod)=>{
    const {fs,low,y}=shape(building.p,elevation,b),[f,g]=fs,L=f.length,D=g.length
    for(const e of fs)e.panel(e.length/2,low,e.length,y-low,0,slab)
    f.poly([0,y,0],[L,y,0],[L,y,-D],[0,y,-D],inside)
    const n=Math.round(L/step)
    for(let k=0;k<floors;k++){
      const t=y+k*storey,[from,to]=roof(t,k)
      for(const [i,e] of fs.entries()){
        const c=Math.round(e.length/step),w=e.length/c
        for(let j=0;j<c;j++){
          const along=i===0?j*w:i===2?e.length-(j+1)*w:i===1?L:0
          if(along<from-.1||along>to+.1)continue
          e.box(j*w+.2,t,.4,storey-.24,.02,.4,column,true)
          if(filled)bay(b,e,(j+.5)*w+.2,w-.4,t,mix(i*17+j,k,3)*(1-filled)+filled*(k<floors-1?1:.6),lod)
        }
      }
      // Slab over this storey, with its underside.
      const c=(from+to)/2,l=to-from,h=t+storey
      f.box(c,h-.24,l,.24,.05,D+.1,slab,true)
      if(lod<2)for(let j=0;j<=n;j++){
        const x=j*L/n
        if(x<from-.1||x>to+.1)continue
        f.box(Math.min(L-.2,Math.max(.2,x)),h-.55,.32,.32,-.4,D-.8,j%3?slab:rust,true)
      }
      // Rows of inner columns and the corridor wall.
      for(const d of [.37,.63])for(let j=0;j<=n;j+=1)if(j*L/n>=from-.1&&j*L/n<=to+.1)
        f.box(Math.min(L-.25,Math.max(.25,j*L/n)),t,.36,storey-.24,-D*d,.36,column,true)
      if(filled)f.box(c,t,l,storey-.24,-D*.42,.2,inside,true)
    }
  }
}
const {tall,low}=wings,lengthOf=(w:{s0:number;s1:number})=>w.s1-w.s0
const block4:Draw=(b,building,elevation,lod)=>{
  carcass(tall.floors,3.5,.35,(_y,k)=>k===tall.floors-1?[0,lengthOf(tall)*.75]:[0,lengthOf(tall)])(b,building,elevation,lod)
  // Part of the steel roof frame is up and rusts above the last slab.
  const {fs:[f,g],y}=shape(building.p,elevation,b),D=g.length,top=y+tall.floors*storey
  for(let i=0;i<(lod===2?3:6);i++){
    const x=2+i*(lod===2?7.5:3)
    f.box(x,top,.14,1.9,-D*.5,.14,rust,true)
    f.poly([x-.09,top+.05,-.3],[x+.09,top+.05,-.3],[x+.09,top+1.95,-D*.5],[x-.09,top+1.95,-D*.5],rust)
    f.poly([x-.09,top+1.95,-D*.5],[x+.09,top+1.95,-D*.5],[x+.09,top+.05,-D+.3],[x-.09,top+.05,-D+.3],rust)
    f.poly([x+.09,top-.03,-.3],[x-.09,top-.03,-.3],[x-.09,top+1.85,-D*.5],[x+.09,top+1.85,-D*.5],rust,.6)
    f.poly([x+.09,top+1.85,-D*.5],[x-.09,top+1.85,-D*.5],[x-.09,top-.03,-D+.3],[x+.09,top-.03,-D+.3],rust,.6)
  }
  f.box(9.5,top+1.85,15.4,.14,-D*.5,.14,rust,true)
}
const frame=carcass(low.floors,5,0,(_y,k)=>k?[0,lengthOf(low)*.67]:[0,lengthOf(low)])

const one=(id:number,draw:Draw):readonly [number,BuildingHooks]=>
  [id,{replace:({b,building,elevation,lod})=>{draw(b,building,elevation,lod);return true}}]
export const place:Place={name:'unfinishedDorm',buildings:[one(drumId,round),one(tallWingId,block4),one(lowWingId,frame)]}

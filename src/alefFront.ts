import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

// The boulevard fence stays intact. The passage is beyond its end.
// Depth, passage width and panel count are estimates.
export const alefFront={id:47497166,edge:4,depth:9}

// Along the frontage beyond the end of the classroom wing. The second
// gate takes the diagonal path across the lawn toward the side of the wing.
export const alefPassage={end:1.8,railEnd:27.3,sideGate:28.2,sideStart:29.1,limit:34.35,wall:4.6,halfWidth:.85}
// The longitudinal path and the bend are visible in the ORT aerial.
// End the outer leg on footway 1497281194. The inner end is an estimate.
export const alefWalk:[number,number][][]=[
  [[.9,11.8],[.9,3],[1.5,-2],[1.65,-14]],
  [[-65,1.6],[1.15,1.6]],
  [[1.56,-6.8],[alefPassage.sideGate,8.3],[alefPassage.sideGate,11.8]]
]
export function onAlefWalk(u:number,d:number){
  for(const line of alefWalk)for(let i=1;i<line.length;i++){
    const [ax,ay]=line[i-1],[bx,by]=line[i],dx=bx-ax,dy=by-ay
    const t=Math.max(0,Math.min(1,((u-ax)*dx+(d-ay)*dy)/(dx*dx+dy*dy)))
    if(Math.hypot(u-ax-t*dx,d-ay-t*dy)<alefPassage.halfWidth)return true
  }
  return false
}

// The panorama of August 2016 shows turquoise mesh on wide flat posts with a
// thinner one between them. The dense dark bars of the 2021–2024 pictures are
// a later fence. A closed wicket stands 21 m from the eastern corner.
const teal=0x24767a,wide=0x1f6c74,wire=0x4d8a88
const alefWicket=21.3
type Run=(at:number)=>[u:number,d:number]

export function schoolRailing(f:Face,height:Elevation,lod:number){
  const d=alefFront.depth
  const {end,railEnd,sideStart,limit}=alefPassage
  const grade=(u:number,v:number)=>height(f.x+f.u*u-f.v*v,f.z+f.v*u+f.u*v)
  function run(start:number,stop:number,point:Run,across=false){
    const n=Math.max(1,Math.round((stop-start)/1.55)),span=(stop-start)/n
    // Along the wall a box is wide in u. On the return it is deep in d.
    const box=(at:number,y:number,w:number,h:number,t:number,col:number,out=0)=>{
      const [u,v]=point(at)
      if(across)f.box(u,y,t,h,v+w/2,w,col,true)
      else f.box(u,y,w,h,v+t/2+out,t,col,true)
    }
    for(let i=0;i<=n;i++){
      const at=start+i*span,y=grade(...point(at)),broad=i%2===0
      box(at,y-.15,broad?.24:.07,broad?1.72:1.62,broad?.09:.07,broad?wide:teal)
      if(i===n)break
      const mid=at+span/2,base=grade(...point(mid))
      for(const h of [.1,1.43])box(mid,base+h,span-.02,.045,.045,teal)
      if(lod===2)continue
      const bars=lod?4:11
      for(let j=1;j<=bars;j++)box(at+j*span/(bars+1),base+.12,.011,1.33,.012,wire)
      if(!lod)for(let k=1;k<7;k++)box(mid,base+.12+k*.19,span-.05,.011,.012,wire)
    }
  }
  const front:Run=at=>[at,d]
  run(0,f.length,front)
  run(f.length+end,f.length+railEnd,front)
  run(f.length+sideStart,f.length+limit,front)
  // Return the last panel to No. 12, whose corner lies 4.7 m out from the school.
  run(alefPassage.wall,d,at=>[f.length+limit,at],true)
  const u=f.length-alefWicket,y=grade(u,d)
  for(const side of [-1,1])f.box(u+side*.62,y-.1,.14,1.86,d+.1,.14,wide,true)
  f.box(u,y+.12,1.06,.86,d+.075,.04,teal,true)
  for(const h of [.98,1.58])f.box(u,y+h,1.06,.05,d+.08,.05,teal,true)
  if(lod<2)for(let k=-3;k<=3;k++)f.box(u+k*.15,y+1,.018,.6,d+.07,.02,teal,true)
}

// The end wall by the passage: a door under a small white canopy, painted
// ground floor and one tall stair window above it. Position is read from the
// 2016 panorama to about half a metre. Leaf and frame details are estimated.
const alefDoor=7.6
export function alefSide(f:Face,y:number,rise:number,top:number,height:Elevation,lod:number){
  const w=f.length,x=alefDoor,sill=height(f.x+f.u*x,f.z+f.v*x)+.14
  f.panel(w/2,y-1.8,w,rise+1.7,.03,0x91a1a4)
  f.box(w/2,y+rise-.12,w,.07,.07,.08,0x7d8a8c,true)
  f.box(w/2,top-.255,w,.096,.402,.17,0x56483b,true)
  f.box(x,sill-.4,2.1,.4,.95,.95,0xa09c92,true)
  f.panel(x,sill,1.62,2.22,.05,0x24292b)
  for(const side of [-1,1]){
    f.box(x+side*.4,sill+.03,.75,2.1,.12,.06,0x55636a)
    f.box(x+side*.85,sill,.1,2.24,.14,.12,0xd9ddd9)
    if(!lod)f.box(x+side*.09,sill+.98,.035,.26,.17,.05,0xb9bdb8)
  }
  f.box(x,sill+2.24,1.8,.1,.14,.12,0xd9ddd9)
  f.box(x,sill+2.52,2.7,.16,1.15,1.14,0xe5e8e6,true)
  f.box(x,sill+2.68,2.8,.05,1.2,1.18,0x4b7fa6,true)
  if(lod<2)for(const side of [-1,1])f.box(x+side*1.2,sill+2.05,.05,.5,.5,.05,0x6f7a7c)
  // The glazing spans both landings between the three floors.
  const from=y+rise+.35,to=top-1,n=6,h=(to-from)/n
  f.panel(x,from-.08,1.76,to-from+.16,.05,0x6d6458)
  for(let k=0;k<n;k++)for(const side of [-1,1])f.pane(x+side*.4,from+k*h+.05,.74,h-.1,.08,3+k%3*3,0x9aa7a9)
  if(lod<2)f.box(x,from-.14,1.9,.08,.16,.16,0x969c95,true)
}

// The second photograph shows painted diamond lattice over the ground-floor
// lights. Keeping the grille planar avoids dozens of tiny boxes per opening.
export function alefGrille(f:Face,x:number,y:number,w:number,h:number){
  const bar=0xe3e3dc
  const left=x-w*.483,step=w*.966/5
  for(let j=0;j<=5;j++){
    const u=left+step*j
    f.panel(u,y,.022,h,.158,bar)
    if(j===5)continue
    for(const [from,to] of [[u,u+step],[u+step,u]]){
      for(const level of [0,.5]){
        const base=y+h*level,top=base+h*.5
        f.poly([from-.009,base,.161],[from+.009,base,.161],[to+.009,top,.161],[to-.009,top,.161],bar)
      }
    }
  }
  for(const v of [0,.5,1])f.panel(x,y+v*(h-.028),w,.028,.164,bar)
}

export function alefPlinth(f:Face,y:number,top:number){
  const w=f.length
  f.box(w/2,top-.255,w,.096,.402,.17,0x56483b,true)
  f.panel(w/2,y-1.78,w,2.43,.029,0x8c7967)
  const n=Math.round(w/.74),step=w/n
  for(let row=0;row<8;row++){
    const shift=row%2*.5
    for(let i=0;i<n+shift;i++){
      const l=Math.max(0,i-shift)*step,r=Math.min(n,i+1-shift)*step
      const c=[0xc5b69d,0xb2a58f,0xc2b5a0,0xbfb097,0xcabca6][(i*7+row*row)%5]
      f.panel((l+r)*.5,y+.65-(row+1)*.298,r-l-.019,.278,.044,c,f.batches.plain,1.2,.72)
    }
  }
  f.box(w/2,y+.62,w,.076,.126,.137,0x998879)
  f.patina(w/2,y-.69,w,1.32,.049,1)
}

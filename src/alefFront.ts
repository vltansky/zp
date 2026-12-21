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

export function schoolRailing(f:Face,height:Elevation,lod:number){
  const d=alefFront.depth
  const {end,railEnd,sideStart,limit}=alefPassage
  const grade=(u:number)=>height(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  const post=0x164b3e
  function run(start:number,stop:number){
    const n=Math.round((stop-start)/2.6),span=(stop-start)/n
    for(let i=0;i<=n;i++){
      const x=start+i*span,y=grade(x)
      f.box(x,y-.12,.106,1.93,d+.053,.106,post,true)
      if(!lod)f.box(x,y+1.81,.117,.024,d+.058,.117,0x41745a,true)
      // The boulevard fence ends at the turn. Return the mesh into the
      // posts without closing the passage or placing a door in this elevation.
      if(!lod&&(i===n||i===0)){
        for(const h of [.36,1.42])f.box(x,y+h,.154,.128,d+.081,.162,0x486853,true)
        f.box(x,y+1.835,.146,.053,d+.073,.146,0x355743,true)
      }
      if(i===n)continue
      // Short stepped sections follow the sloping lawn. The rolled sheet at
      // the foot is visible in both standing sections of the damaged fence.
      const u=x+span*.5,base=grade(u)+.075
      const green=[0x225849,0x205142,0x205648,0x245546][i%4]
      f.box(u,base,span-.08,.52,d+.018,.036,green,true)
      for(const h of [.5,1.6])f.box(u,base+h,span-.07,.051,d+.037,.066,post,true)
      if(lod===2)continue
      const bars=lod?9:15
      for(let j=1;j<=bars;j++){
        const at=x+j*span/(bars+1)
        f.box(at,base+.53,lod?.038:.027,1.07,d+.016,.032,post,true)
        if(!lod)f.panel(at,base+.02,.019,.465,d+.021,0x173f36)
      }
      if(!lod){
        for(let k=1;k<4;k++)f.box(u,base+.53+k*.254,span-.08,.019,d+.023,.046,0x375c4d,true)
        for(const side of [-1,1])f.box(u+side*(span*.5-.094),base+.54,.037,1.06,d+.028,.056,post,true)
      }
      if(!lod)f.box(u,base-.021,span-.07,.046,d+.039,.078,0x284c41,true)
    }
  }
  run(0,f.length)
  run(f.length+end,f.length+railEnd)
  run(f.length+sideStart,f.length+limit)
  // Return the last panel to No. 12, whose corner lies 4.7 m out from the school.
  {
    const u=f.length+limit,start=alefPassage.wall
    const count=Math.ceil((d-start)/2.6),step=(d-start)/count
    const level=(v:number)=>height(f.x+f.u*u-f.v*v,f.z+f.v*u+f.u*v)
    for(let i=0;i<count;i++){
      const v=start+i*step,base=level(v+step/2)+.075
      f.box(u,level(v)-.12,.106,1.93,v+.053,.106,post,true)
      f.box(u,base,.036,.52,v+step-.04,step-.08,0x205648,true)
      for(const h of [.5,1.6])f.box(u,base+h,.066,.051,v+step-.035,step-.07,post,true)
      if(lod===2)continue
      const bars=lod?9:15
      for(let j=1;j<=bars;j++)f.box(u,base+.53,.032,1.07,v+j*step/(bars+1)+.015,.03,post,true)
    }
  }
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

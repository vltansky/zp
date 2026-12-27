import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {shopDoor,type Frontage} from './storefronts.ts'

// The entrances share the arcade's steps and glass batch. Keep the real
// doorway centre in shopDoor so the footway and terrace planning agree.
export function prospectCafe(f:Face,front:Frontage,y:number,index:number,near:boolean,pub:boolean){
  const {center:x,width:w,name}=front,door=shopDoor(front)
  const left=x-w/2,right=x+w/2,edge=pub?.49:.76
  const wall=pub?0x327059:0x514f4d,frame=pub?0x672331:0xb8b6af
  const gold=0xeab748
  f.box(x,y-.73,w,3.52,.25,.28,wall)
  displayGlass(f,x,y+.19,w-.11,2.05,index)
  for(const u of [left+.055,door-edge,door+edge,right-.055])
    f.box(u,y+.18,.105,2.12,.395,.13,frame)
  f.panel(door,y+.18,.05,2.01,.366,frame)
  f.box(door,y+1.97,edge*2,.08,.395,.134,frame)
  f.box(door,y+.04,edge*2+.28,.16,.68,.72,frame)
  f.box(door,y-.52,edge*2+.5,.61,1.02,1.06,0x92877d)
  if(near)for(const side of [-1,1])f.box(door+.084*side,y+.91,.028,.31,.429,.044,0xbda884)
  if(pub){
    for(const side of [-1,1]){
      const width=w/2-edge-.1,mid=x+side*(edge+width/2+.05),rise=.54
      f.box(mid,y,width,.68,.396,.19,wall)
      f.box(mid,y+.67,width,.05,.423,.174,frame)
      // Two arched windows flanking the recessed red double door.
      const steps=near?12:6
      for(let i=0;i<steps;i++){
        const a=i*Math.PI/steps,b=(i+1)*Math.PI/steps
        const l=mid-width*.5*Math.cos(a),r=mid-width*.5*Math.cos(b)
        const lo=y+1.65+rise*Math.sin(a),hi=y+1.65+rise*Math.sin(b)
        f.poly([l,lo,.39],[r,hi,.39],[r,y+2.26,.39],[l,y+2.26,.39],wall)
        f.poly([l,lo-.065,.395],[r,hi-.065,.395],[r,hi,.395],[l,lo,.395],frame)
      }
    }
    f.box(x,y+2.22,w*.89,.56,.51,.28,0x19171e)
    for(const h of [2.245,2.736])f.panel(x,y+h,w*.865,.014,.516,gold)
    f.text(name,x,y+2.265,.335,.529,0xffffff,true)
    f.text('PUB',x,y+2.59,.148,.529,gold,true)
    if(near){
      f.text('DRINKS',x-1.09,y+2.38,.109,.529,gold,true)
      f.text('SNACKS',x+1.09,y+2.38,.109,.529,gold,true)
    }
  }else{
    const width=door-edge-left,mid=left+width/2
    for(let i=1;i<4;i++)f.panel(left+i*width/4,y+.19,.055,2.06,.367,frame)
    f.panel(mid,y+1.11,width,.052,.368,frame)
    f.panel(mid,y+.16,width,.11,.369,frame)
    f.box(x,y+2.23,w,.077,.462,.23,gold)
    f.text(name,mid,y+2.316,.392,.421,0xfffbee,true)
    const cy=y+2.507
    f.poly([door-.293,cy,.48],[door,cy-.278,.48],[door+.293,cy,.48],[door,cy+.278,.48],gold)
    f.text('MS',door,cy-.103,.205,.493,0x242427,true)
  }
}

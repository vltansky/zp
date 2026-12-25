import {flowerId} from '../centre/plan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// White panel pavilion at the back of the flower market on Зайцева.
export const place:Place={name:'flowerMarket',buildings:[[flowerId,{replace:({b,building,elevation,lod})=>{
  const p=building.p,h=p.map(q=>elevation(...q)),low=Math.min(...h)-.3,y=Math.max(...h)+.15,top=3
  const fs=p.map((q,i)=>new Face(q,p[(i+1)%4],b)),[f,g,,k]=fs,L=f.length,D=g.length,white=0xe6e7e4
  for(const e of fs){
    e.panel(e.length/2,low,e.length,y-low,.02,0x8b8a86);e.panel(e.length/2,y,e.length,top,0,white)
    e.box(e.length/2,y+top-.1,e.length+.3,.2,.16,.2,0xc9cbca)
    if(!lod)for(let x=1.15;x<e.length-.3;x+=1.15)e.box(x,y,.03,top-.1,.012,.01,0xbfc2c1)
  }
  // Low gabled roof with its ridge towards the street.
  const m=L/2,r=y+top+.95
  f.poly([-.2,y+top+.05,.25],[m,r,.25],[m,r,-D-.2],[-.2,y+top+.05,-D-.2],0x7d8486)
  f.poly([m,r,.25],[L+.2,y+top+.05,.25],[L+.2,y+top+.05,-D-.2],[m,r,-D-.2],0x7d8486)
  for(const [e,d] of [[f,.02],[fs[2],.02]] as const)e.poly([0,y+top,d],[L,y+top,d],[m,r-.05,d],[m,r-.05,d],white)
  // Porch with its own small gable, two steps and a white double door.
  const w=1.6,out=1.7,eave=y+2.55,peak=eave+.75
  f.poly([m-w,eave,out],[m,peak,out],[m,peak,0],[m-w,eave,0],0x7d8486)
  f.poly([m,peak,out],[m+w,eave,out],[m+w,eave,0],[m,peak,0],0x7d8486)
  f.poly([m-w,eave,out],[m+w,eave,out],[m,peak,out],[m,peak,out],white)
  f.poly([m+w,eave,out],[m-w,eave,out],[m-w,eave,0],[m+w,eave,0],0xc9cbca,.7)
  for(const s of [-1,1])f.box(m+s*(w-.1),low,.1,eave-low,out-.05,.1,0xd8dad9,true)
  f.box(m,low,3.2,y-low,out,out,0x9b9993);f.box(m,low,3.2,y-low-.15,out+.35,.35,0xa6a49d)
  f.box(m,y,1.9,2.25,.06,.06,0xf4f4f1)
  for(const s of [-1,1])f.pane(m+s*.46,y+.75,.7,1.3,.09,4+s,0x9fb0b8)
  f.box(m,y+.05,.03,2.2,.08,.02,0xaeb1b0)
  for(const x of [1.4,L-1.4])f.pane(x,y+.95,1.5,1.3,.03,6,0x9fb0b8)
  for(const e of [g,k])for(const x of [D*.3,D*.7])e.pane(x,y+.95,1.4,1.2,.03,5,0x9fb0b8)
  // Red letters stand on the roof edge.
  if(lod<2)f.text('КВІТИ',m,peak+.12,.95,.3,0xd0242c,true)
  return true
}}]]}

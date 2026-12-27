import {flyFlag,stateFlag} from './flagCloth.ts'
import type {Face} from './masonry.ts'
import {gymnasiumId,rise,crown,ends,centre,middle,portal,palette,plaque,wingBays,local} from './gymnasiumPlan.ts'
import type {Building,Elevation,Point} from './types.ts'

// Запорізька гімназія №50. Each helper draws on the mapped wall plane plus a
// depth offset `o`, so risalit fronts reuse the same face and batches.
type Lod=0|1|2
const {risalit,wing,band,plinth,frame,rustic}=palette
const sill=(y:number,j:number)=>y+1.3+j*rise
const glass=2.1,portalWhite=0xf3f1ea,surround=0xe9e1d2

// A risalit volume with a plastered front; returns and lid share the plain batch.
function block(f:Face,x:number,y:number,w:number,h:number,out:number,thick:number,col:number,back:boolean){
  const l=x-w/2,r=x+w/2,t=y+h,k=out-thick
  f.panel(x,y,w,h,out,col,f.batches.stucco,3,.95)
  f.poly([r,y,out],[r,y,k],[r,t,k],[r,t,out],col,.82)
  f.poly([l,y,k],[l,y,out],[l,t,out],[l,t,k],col,.82)
  f.poly([l,t,out],[r,t,out],[r,t,k],[l,t,k],col)
  if(back)f.poly([r,y,k],[l,y,k],[l,t,k],[r,t,k],col)
}

// White PVC replacements in plaster architraves (2011 and 2014 photos).
function windows(f:Face,x:number,y:number,width:number,seed:number,lod:Lod,o:number,floors=[0,1,2]){
  for(const j of floors){
    const h=sill(y,j)
    if(lod===2){f.pane(x,h,width,glass,o+.04,(seed+j*5)%12,0xc8cfd2);continue}
    f.roomWindow(x,h,width,glass,o+.041,(seed+j*5)%12)
    if(lod===1)continue
    f.box(x,h-.05,width+.2,.08,o+.17,.18,surround)
    f.box(x,h+glass,width+.16,.07,o+.11,.12,surround)
    for(const k of [-1,1])f.box(x+k*(width/2+.035),h,.07,glass,o+.1,.11,surround)
  }
}

// Opal globe as a low octagonal sphere; quads wind outward like Face.box.
function globe(f:Face,x:number,y:number,d:number,r:number){
  const rows=[-1,-.7,0,.7,1].map(t=>[t*r,Math.sqrt(1-t*t)*r])
  const at=(a:number,[h,rr]:number[]):[number,number,number]=>[x+Math.cos(a)*rr,y+h,d+Math.sin(a)*rr]
  for(let i=0;i<8;i++){
    const a0=i*Math.PI/4,a1=a0+Math.PI/4
    for(let j=0;j<4;j++)f.poly(at(a1,rows[j]),at(a0,rows[j]),at(a0,rows[j+1]),at(a1,rows[j+1]),0xf6f3ea,.9+.1*Math.sin(a0))
  }
}

// Square frieze niches between the top windows and the cornice.
function niche(f:Face,x:number,y:number,o:number,size=.56){
  f.box(x,y,size+.12,size+.12,o+.05,.06,band)
  f.panel(x,y+.06,size,size,o+.052,0xcfc3b0,f.batches.plain,3,.78)
}

function wingFront(f:Face,y:number,top:number,toX:(s:number)=>number,lod:Lod){
  for(const [i,s] of wingBays().entries()){
    const x=toX(s)
    windows(f,x,y,1.55,i,lod,0)
    if(lod===0)niche(f,x,top-1.02,0)
  }
  if(lod===2)return
  f.box(f.length/2,top-.38,f.length+.2,.38,.24,.3,band,true)
  f.box(f.length/2,top-1.16,f.length,.1,.08,.1,band)
  f.box(f.length/2,y+.5+rise-.12,f.length,.15,.07,.09,band)
}

// Three narrow lights in the end blocks with a single window either side.
function endBlock(f:Face,x:number,y:number,top:number,w:number,lod:Lod,o:number){
  for(const k of [-1,0,1])windows(f,x+k*1.1,y,.78,7+k,lod,o)
  for(const k of [-1,1])windows(f,x+k*3.45,y,1.3,9+k,lod,o)
  if(lod===2)return
  for(const k of [-1,1])niche(f,x+k*2.3,top-1.02,o,.48)
  f.box(x,top-.38,w+.16,.38,o+.14,.2,band,true)
}

function centreBlock(f:Face,x:number,y:number,top:number,w:number,lod:Lod,o:number){
  const roof=top+crown
  // Channelled plaster on the two lower storeys around the portal.
  if(lod===0)for(let h=y+.95;h<y+.5+2*rise;h+=.46)f.box(x,h,w,.035,o+.012,.02,rustic)
  for(const k of [-1,1]){
    windows(f,x+k*6.1,y,1.4,20+k,lod,o)
    windows(f,x+k*.85,y,1.3,23+k,lod,o,[1,2])
    windows(f,x+k*2.55,y,1.3,25+k,lod,o,[1,2])
    windows(f,x+k*3.3,y,1.3,27+k,lod,o,[0])
  }
  if(lod===2)return
  // Recessed attic panel flanked by two square niches.
  for(const [dx,dy,bw,bh] of [[0,-.48,5.8,.13],[0,.52,5.8,.13],[-2.84,-.48,.13,1.13],[2.84,-.48,.13,1.13]])f.box(x+dx,top+dy,bw,bh,o+.07,.08,band)
  f.panel(x,top-.35,5.55,.87,o+.02,0xd8ccb6,f.batches.plain,3,.86)
  for(const k of [-1,1])niche(f,x+k*4.75,top+.42,o,.5)
  f.box(x,roof-.28,w+.22,.28,o+.16,.22,band,true)
  // Third-floor balcony across the four-light group, enclosed in white siding.
  const floor=y+.5+2*rise-.2,bw=7.3,out=o+1.1
  f.box(x,floor,bw+.1,.2,out,1.1,band)
  f.box(x,floor+.2,bw,1.02,out,.05,0xe8e8e1)
  for(const k of [-1,1])f.box(x+k*(bw/2-.025),floor+.2,.05,1.02,out,1.1,0xe1e0d8)
  if(lod===0)for(let h=floor+.32;h<floor+1.2;h+=.135)f.box(x,h,bw,.022,out+.012,.02,0xc9c9c2)
  // The national flag hangs from a short pole at the balcony rail.
  const px=x-1.6
  f.box(px,floor+1.1,.045,1.9,out-.1,.045,0x6e6e6a)
  flyFlag(f,px,floor+2.74,out-.12,.95,.64,stateFlag,lod,{wall:true})
}

function entrance(f:Face,x:number,ground:number,lod:Lod){
  const o=centre.out,step=ground+.15,d=portal.out,half=portal.width/2
  f.box(x,ground-.35,5.2,step-ground+.35,d+portal.landing,portal.out-o+portal.landing,0x9e978d)
  // White glazed double doors with a transom under the portal.
  f.pane(x,step,1.5,2.25,o+.03,4,0xd9e1e4)
  f.pane(x,step+2.34,1.5,.62,o+.03,6,0xd2dadd)
  if(lod<2)for(const [dx,dy,bw,bh] of [[-.78,0,.08,3.02],[.78,0,.08,3.02],[0,0,.06,2.3],[0,2.26,1.64,.09],[0,2.96,1.64,.09]])f.box(x+dx,step+dy,bw,bh,o+.06,.05,frame)
  for(const k of [-1,1])f.box(x+k*(half+.12),step,.45,3.1,d,d-o,portalWhite)
  f.box(x,step+3.1,portal.width+.94,1.3,d,d-o,portalWhite,true)
  f.box(x,step+4.4,portal.width+1.04,.09,d+.05,d-o+.05,0xe1ddd2)
  if(lod===2)return
  // Globe lamps at the inner heads of the piers.
  for(const k of [-1,1]){
    f.box(x+k*(half-.24),step+2.78,.05,.05,d-.35,.12,0x3f3f3d)
    globe(f,x+k*(half-.24),step+2.6,d-.46,.17)
  }
  // Blue board in a timber frame on the portal head, with the 2011 wording.
  const board=step+3.25,face=d+.012
  f.box(x,board,1.2,.86,face+.03,.03,0x8a5a32)
  f.box(x,board+.07,1.08,.72,face+.045,.015,0x234780)
  if(lod===1)return
  for(const [dx,dy,bw,bh] of [[0,.66,.012,.08],[-.025,.66,.012,.06],[.025,.66,.012,.06],[0,.655,.07,.01]])f.box(x+dx,board+dy,bw,bh,face+.052,.005,0xd8b65c)
  const lines=[[.6,.038],[.49,.075],[.39,.041],[.315,.041],[.24,.041],[.17,.032]]
  for(const [i,str] of plaque.entries())f.text(str,x,board+lines[i][0],lines[i][1],face+.055,0xe2c46e)
  // Black granite plaque to cosmonaut Нелюбов right of the door (2011 photo).
  const m=x+4.95
  f.box(m,ground+1.25,.62,.86,o+.03,.03,0x1b1b1d)
  f.box(m,ground+1.72,.26,.3,o+.033,.004,0x56565a)
  for(let i=0;i<5;i++)f.box(m,ground+1.35+i*.065,.46,.014,o+.033,.003,0x9b9a97)
}

function rearWall(f:Face,y:number,top:number,lod:Lod){
  const n=Math.max(1,Math.round(f.length/3.3)),w=f.length/n,long=f.length>40
  for(let i=0;i<n;i++){
    const x=(i+.5)*w
    if(long&&i===Math.floor(n/2)){
      f.pane(x,y+.2,1.5,2.3,.03,5,0xd0d6d8)
      f.box(x,y+2.6,2.4,.16,1.2,1.2,band)
      windows(f,x,y,1.4,i,lod,0,[1,2])
    }else windows(f,x,y,long?1.4:1.3,i+40,lod,0)
  }
  if(lod<2)f.box(f.length/2,top-.38,f.length+.2,.38,.24,.3,band,true)
}

// Replaces the generic shell; `face` builds a Face on this building's batches.
export function gymnasiumBuilding(face:(a:Point,b:Point)=>Face,building:Building,ring:Point[],bottom:number,top:number,elevation:Elevation,lod:Lod){
  if(building.id!==gymnasiumId)return false
  const y=ring.reduce((sum,p)=>sum+elevation(...p),0)/ring.length
  const base=y+.75
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=face(a,end),m=f.length/2
    const [s0,o0]=local(a),[s1,o1]=local(end)
    f.panel(m,bottom,f.length,top-bottom,0,wing,f.batches.stucco,3,.93)
    f.box(m,bottom,f.length+.12,base-bottom,.06,.06,plinth)
    if(Math.abs(o0)>.6||Math.abs(o1)>.6){
      rearWall(f,y,top,lod)
      continue
    }
    // Street front: plan positions map onto this edge in either direction.
    const toX=(s:number)=>s1>s0?s-s0:s0-s
    wingFront(f,y,top,toX,lod)
    for(const r of [...ends,centre]){
      const x=toX((r.from+r.to)/2),w=r.to-r.from,raised=r===centre
      block(f,x,bottom,w,(raised?top+crown:top)-bottom,r.out,raised?r.out+3:r.out,raised?risalit:wing,raised)
      f.box(x,bottom,w+.12,base-bottom,r.out+.06,r.out+.06,plinth)
      if(!raised){endBlock(f,x,y,top,w,lod,r.out);continue}
      centreBlock(f,x,y,top,w,lod,r.out)
      const door=toX(middle),out=r.out+1.5
      entrance(f,door,elevation(f.x+f.u*door-f.v*out,f.z+f.v*door+f.u*out),lod)
    }
  }
  return true
}

import {Face,type Vertex} from '../masonry.ts'
import {domeCross,domeProfile,halfDisc,prism,tangent,turned,type Axis} from '../turnedForms.ts'
import type {BuildingHooks,Place} from './place.ts'

const cream=0xecd1a0,white=0xf5efe2,tin=0x61727a,gilt=0xd4a133,glass=0x273037

function slit(f:Face,x:number,y:number,h:number,r:number,near:boolean){
  f.panel(x,y,2*r,h,.034,glass)
  halfDisc(f,x,y+h,r,.034,glass,6)
  if(!near)return
  halfDisc(f,x,y+h,r+.066,.06,white,8,r)
  for(const s of [-1,1])f.panel(x+s*(r+.03),y,.065,h,.06,white)
  f.box(x,y-.08,2*r+.22,.09,.14,.16,white)
  for(let i=1;i<4;i++)f.panel(x,y+h*i/4,2*r,.034,.055,0x877866)
}

// Tovaryska 68. A technical storey over the sixteenth residential floor.
// Keep the existing doors, balconies and walkway plan on the stock walls.
const tower:BuildingHooks={facade({ring,top,tint,cap,b,lod,building}){
  if(ring.length!==4||building.levels!==16)return false
  const eave=top+2.13
  cap(b,ring,eave,0x787572)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,top,w,eave-top,0,tint,b.stucco)
    f.box(w/2,eave-.16,w+.15,.17,.18,.2,0x86817a)
    if(lod===2)continue
    const n=Math.round(w/7)
    for(let j=0;j<n;j++){
      const x=w*(j+.5)/n
      f.panel(x,top+.84,.79,.46,.025,glass)
      if(!lod)for(let k=1;k<=3;k++)f.panel(x,top+.84+k*.11,.79,.037,.047,tin)
    }
  }
  return false
}}

// The photographed porch faces the break in the fence. Keep its posts and
// recessed door inside the mapped projection so the footpath stays clear.
export const place:Place={name:'borodynskyi',buildings:[[725956111,tower],[475887523,{replace({building,b,elevation,lod}){
  const {p}=building
  if(p.length!==12)return false
  const ground=p.map(q=>elevation(...q)),base=Math.min(...ground)-.4,y=Math.max(...ground)+.08
  const front=new Face(p[3],p[2],b),m=front.length/2,axis:Axis=[m,-9.05]
  const seg=lod===0?24:lod===1?16:12
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    const eave=y+(i>=1&&i<=3?4.5:6.1)
    f.panel(x,base,w,y-base,0,0x84776b)
    f.panel(x,y,w,eave-y,i===2?-1.68:0,cream)
    f.box(x,eave-.24,w+.26,.24,.2,.24,white,true)
    if(i===2){
      f.box(x,y,2.04,2.84,-1.58,.12,0x49342c,true)
      for(const s of [-1,1]){
        f.box(x+s*1.86,y,.53,4.3,0,1.7,cream,true)
        f.panel(x+s*.46,y+.55,.78,2,-1.56,glass)
        if(!lod)for(let j=1;j<6;j++)f.panel(x+s*.46,y+.55+j*.34,.78,.035,-1.53,0x927f66)
      }
      f.box(x,y,3.5,.09,.04,1.74,0xaaa59d,true)
      f.box(x,eave-.56,w,.34,0,1.8,cream,true)
      f.box(x,eave-.06,w+.46,.13,.26,2.59,white,true)
      f.poly([-.24,eave+.06,.26],[w+.24,eave+.06,.26],[x,eave+1.4,-1.58],[x,eave+1.4,-1.58],tin)
      for(const side of [-1,1]){
        const edge=x+side*(x+.24)
        const a:Vertex=[edge,eave+.06,.26],c:Vertex=[edge,eave+.06,-2.32]
        const peak:Vertex=[x,eave+1.4,-1.58]
        f.poly(side>0?a:c,side>0?c:a,peak,peak,tin)
      }
    }else if(w>3){
      const n=w>11?3:w>6?2:1
      for(let j=0;j<n;j++)slit(f,(j+.5)*w/n,y+1.42,2.55,.29,!lod)
      if(lod!==2)for(const s of [-1,1])f.box(x+s*(x-.24),y,.26,5.86,.13,.15,white)
    }
  }
  // The four shoulders carry the arched centre. Preserve the drum, cap
  // and cross even when the thin window surrounds disappear at distance.
  const q=Math.PI/4
  front.box(m,y+4.26,13.64,1.86,-2.22,13.6,cream,true)
  front.box(m,y+6,14.38,.16,-1.86,14.38,white,true)
  prism(front,axis,[[10.45,y+6.07],[5.8,y+8.08]],4,q,tin)
  prism(front,axis,[[6.12,y+6.3],[6.12,y+8.72]],4,q,cream)
  for(let i=0;i<4;i++){
    const f=tangent(front,axis,4.34,i*2*q)
    halfDisc(f,0,y+8.66,2.55,.02,cream,seg)
    halfDisc(f,0,y+8.66,2.7,.05,white,seg,2.38)
    const vault=(j:number,d:number):Vertex=>[2.71*Math.cos(Math.PI*j/seg),y+8.66+2.71*Math.sin(Math.PI*j/seg),d]
    for(let j=0;j<seg;j++)f.poly(vault(j,-3),vault(j+1,-3),vault(j+1,.06),vault(j,.06),tin)
    f.box(0,y+8.51,8.91,.21,.17,.23,white,true)
  }
  prism(front,axis,[[6.36,y+8.72],[2.03,y+11.33]],4,q,tin)
  const s=Math.PI/10
  prism(front,axis,[[2.06,y+10.56],[2.06,y+13.98]],10,s,cream)
  for(const h of [11.13,13.91])prism(front,axis,[[2.04,y+h-.2],[2.26,y+h],[2.26,y+h+.14],[1.92,y+h+.17]],10,s,white)
  for(let i=0;i<10;i++)slit(tangent(front,axis,2.06*Math.cos(s),i*2*s),0,y+11.52,1.66,.17,!lod)
  turned(front,axis,domeProfile(2,y+14.05,1.63,lod?5:9),seg,gilt,.12)
  domeCross(front,axis,y+15.64,y+18.28,seg,gilt)
  return true
}}]]}

import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {depth,shades} from './entrances/zvenyhorodskaMarket.ts'
import {arcade,rows} from './scenery/zvenyhorodskaMarket.ts'

const tin=0xbabbb4,steel=0x596267,fascia=0xe0dacc,blue=0x608cab

// Two parasols in the 18 August view from the street. No logos or goods.
function shade(f:Face,x:number,d:number,y:number,color:number){
  f.box(x,y,.08,2.55,d+.04,.08,steel,true)
  f.box(x,y+.79,1.6,.08,d+.4,.8,tin,true)
  for(const side of [-1,1])f.box(x+side*.66,y-.08,.06,.89,d+.3,.6,steel,true)
  const edge=(i:number):[number,number,number]=>[x+1.54*Math.cos(i*Math.PI/4),y+2.12,d+1.54*Math.sin(i*Math.PI/4)]
  const peak:[number,number,number]=[x,y+2.63,d]
  for(let i=0;i<8;i++){
    const a=edge(i),c=edge(i+1)
    f.poly(c,a,peak,peak,color)
    f.poly(a,c,peak,peak,color,.6)
    f.poly(c,a,[a[0],y+2,a[2]],[c[0],y+2,c[2]],color)
  }
}

function stall(i:number):BuildingHooks{
  const {building,at,length:w,half:h}=rows[i]
  return {shell({b,y,bottom,lod,elevation}){
    const f=new Face(at(0,0),at(w,0),b),arch=building.id===arcade
    const n=Math.round(w/3),step=w/n,eave=y+2.5
    // The blue vault spans a central passage. Elsewhere the two
    // counter fronts share one roof and a solid low base.
    if(!arch){
      f.box(w/2,bottom,w,y+.84-bottom,h,2*h,tin,true)
      f.box(w/2,y+.84,w,1.1,.07,.14,steel,true)
      if(!lod)for(let j=1;j<n;j++)f.box(j*step,y+.85,.045,1.48,h-.38,2*h-.76,tin,true)
    }
    for(const side of [-1,1]){
      const d=side*h
      if(arch)f.box(w/2,bottom,w,y+.84-bottom,d+(side<0?1:0),1,tin,true)
      f.box(w/2,eave-.17,w+.24,.18,d+.11,.22,fascia,true)
      if(lod<2)f.box(w/2,y+.83,w,.07,d+.14,.28,steel,true)
      const spacing=lod===2?w:step
      for(let j=0;j<=(lod===2?1:n);j++)
        f.box(j*spacing,y+.84,.09,1.66,d+.05,.1,steel,true)
    }
    if(i===6&&lod<2){
      for(const [s,color] of shades){
        const x=w/2+s,d=h+depth
        shade(f,x,d,elevation(...at(x,d)),color)
      }
      for(let j=0;j<n;j++){
        f.pane(step*(j+.5),y+.93,step-.17,1.31,h-.08,5,0x596874)
        f.box(step*(j+.5),y+1.52,step,.06,h,.1,fascia,true)
      }
    }
    const spans=arch?10:2,r=h+.22
    const roof=(d:number)=>eave+(arch?1.96*(1-(d/r)**2):.4*(1-Math.abs(d)/r))
    for(let j=0;j<spans;j++){
      const a=r*(1-2*j/spans),c=r*(1-2*(j+1)/spans),ya=roof(a),yc=roof(c)
      f.poly([-.14,ya,a],[w+.14,ya,a],[w+.14,yc,c],[-.14,yc,c],arch?blue:tin)
      f.poly([-.14,yc,c],[w+.14,yc,c],[w+.14,ya,a],[-.14,ya,a],steel)
      for(const x of [-.14,w+.14]){
        const u=x<0?c:a,v=x<0?a:c
        f.poly([x,eave-.08,u],[x,eave-.08,v],[x,roof(v),v],[x,roof(u),u],tin)
      }
      if(!lod&&arch)for(let k=0;k<=n;k++){
        const x=k*step
        f.poly([x-.045,ya+.025,a],[x+.045,ya+.025,a],[x+.045,yc+.025,c],[x-.045,yc+.025,c],steel)
      }
    }
    return true
  }}
}

export const place:Place={name:'zvenyhorodska-market',buildings:rows.map(({building},i)=>[building.id,stall(i)] as const)}

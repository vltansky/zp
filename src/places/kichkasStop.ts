import {interiors} from '../retail.ts'
import {Face} from '../masonry.ts'
import {storefront} from '../facades.ts'
import {displayGlass} from '../shopGlass.ts'
import {depth,parasols,table} from './entrances/kichkasStop.ts'
import type {BuildingHooks,Place} from './place.ts'
import {grill,kiosks,southRow} from './scenery/kichkasStop.ts'

const iron=0x433f3b,cream=0xefe0ba

function umbrella(f:Face,x:number,h:number){
  f.box(x,h,.081,2.78,depth+.04,.08,iron,true)
  f.box(x,h+.91,table,.08,depth+table/2,table,0x995836,true)
  f.box(x,h,.54,.12,depth+.27,.54,iron,true)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,c=a+Math.PI/4,r=1.52
    const l:[number,number,number]=[x+r*Math.cos(a),h+2.23,depth+r*Math.sin(a)]
    const b:[number,number,number]=[x+r*Math.cos(c),h+2.23,depth+r*Math.sin(c)]
    const peak:[number,number,number]=[x,h+2.8,depth]
    const tint=i%2?cream:0xa53d32
    f.poly(l,b,peak,peak,tint,.68)
    f.poly(b,l,peak,peak,tint)
    f.poly(b,l,[l[0],h+2.08,l[2]],[b[0],h+2.08,b[2]],tint)
  }
}

const kiosk:BuildingHooks={facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==4||building.levels!==1)return false
  const cafe=building.id===grill
  const tint=cafe?0x895339:building.id===southRow?0x476664:[0xbb8353,0x4b7173,0x9b5440][kiosks.indexOf(building.id)]
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
    const ground=(s:number,d=0)=>elevation(f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u)
    f.panel(x,bottom,w,top-bottom,0,cafe?0x93684b:0xe0dbc9)
    f.box(x,top-.24,w+.22,.28,.17,.18,iron,true)
    f.box(x,bottom,w,.31+ground(x)-bottom,.036,.04,iron)
    if(!lod)for(let s=.43;s<w;s+=.43)f.panel(s,bottom,.018,top-bottom,.013,0x927f6a)
    if(a!==building.p[cafe?2:3])continue
    const overhang=cafe?2.42:.84
    f.box(x,top-.5,w+.19,.12,overhang,overhang+.02,tint,true)
    f.box(x,top-.68,w+.19,.22,overhang,.07,tint,true)
    if(cafe){
      const h=ground(x)
      displayGlass(f,x,h+.98,4.35,1.41,interiors.indexOf('cafe'),[0,1,4.35],false,.06)
      f.box(x,h+.89,4.65,.11,.41,.44,iron,true)
      for(const side of [-1,1])f.box(x+side*2.23,h+.98,.11,1.49,.12,.14,cream)
      // A shallow brazier behind the service counter.
      f.box(x+1.19,h+1,1.48,.22,.38,.31,iron,true)
      if(!lod)for(let i=0;i<7;i++){
        const s=x+.62+i*.19
        f.box(s,h+1.22,.026,.025,.47,.42,cream,true)
        f.box(s,h+1.22,.119,.09,.35,.26,i%2?0x9b5839:0xc37541,true)
      }
      for(const u of parasols)umbrella(f,x+u,ground(x+u,depth))
    }else{
      // At the long stop a mapped bench faces the first three metres.
      // Start with a display, then leave both door approaches clear.
      const lead=building.id===878954818?3.14:0
      if(lead)displayGlass(f,1.75,ground(1.75)+.44,2.99,1.88,0)
      const n=Math.max(1,Math.round((w-lead)/6.5)),span=(w-.36-lead)/n
      for(let j=0;j<n;j++){
        const center=lead+.18+(j+.5)*span
        storefront(f,{center,width:span-.18,name:'',unsigned:true,source:building},ground(center),Math.abs(building.id)+j,3.03,lod===0)
      }
    }
  }
  return true
}}

export const place:Place={name:'kichkas-stop',buildings:[...kiosks,southRow].map(id=>[id,kiosk] as const)}

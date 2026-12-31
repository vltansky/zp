import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {shopfronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'
import {arcade,supermarket} from './scenery/tenisnaPlan.ts'

const trim=0xe0ddcf,steel=0x44525b,blue=0x23487b

// An uninterrupted band above a single shop, separate bays opposite it.
function ribbon(f:Face,x:number,w:number,y:number,h:number,lod:number){
  const count=Math.ceil(w/1.85),span=w/count
  f.panel(x,y,w,h,.058,steel)
  for(let i=0;i<count;i++){
    const u=x-w/2+span*(i+.5)
    f.pane(u,y+.1,span-.09,h-.2,.076,5,0x829eaa)
    if(!lod)f.panel(u,y+h*.68,span-.09,.061,.091,steel)
  }
  f.box(x,y-.05,w+.08,.09,.21,.23,trim)
}

function aerials(f:Face,y:number){
  for(const at of [5.8,f.length-6.2]){
    f.box(at,y,.7,.42,-2.1,.7,steel,true)
    f.box(at,y+.4,.12,3.6,-2.37,.12,steel,true)
    for(const h of [1.55,3.1])f.box(at,y+h,1.35,.083,-2.37,.12,steel,true)
    for(const s of [-1,1])f.box(at+s*.62,y+1.3,.28,2.03,-2.18,.25,trim,true)
  }
}

const shops:BuildingHooks={facade({building,b,ring,bottom,top,y,elevation,lod}){
  const atb=building.id===supermarket,front=building.p[atb?0:2]
  if(building.p.length!==(atb?4:6))return false
  const entry=shopfronts.get(building)?.get(front)?.[0]
  if(atb&&!entry)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const grade=(s:number)=>elevation(f.x+f.u*s,f.z+f.v*s)
    f.panel(x,bottom,w,top-bottom,0,atb?0xdad7cd:0xcdbca3)
    f.panel(x,bottom,w,y+.49-bottom,.009,0x716f6b,b.basement)
    f.box(x,top-.26,w+.15,.35,.21,.26,steel)
    if(lod<2)for(let j=1;j<Math.round(w/1.32);j++)
      f.panel(j*w/Math.round(w/1.32),bottom,.018,top-bottom,.013,0x918f85)
    if(a!==front){
      if(w>12)ribbon(f,x,w-2.3,top-2.68,1.63,lod)
      continue
    }
    if(atb&&entry){
      aerials(f,top)
      ribbon(f,x,w-1.5,top-3.09,2.26,lod)
      const {center,width}=entry,h=grade(center)
      storefront(f,entry,h,building.id,3.6,lod===0)
      for(const [l,r] of [[.48,center-width/2],[center+width/2,w-.48]]){
        const n=Math.round((r-l)/2),span=(r-l)/n
        f.box((l+r)/2,h+2.39,r-l,.57,.49,.51,blue)
        for(let j=0;j<n;j++){
          const s=l+(j+.5)*span
          displayGlass(f,s,h+.38,span-.06,1.93,interiors.indexOf('market'),[j,n,r-l])
          f.box(s-span/2,h+.27,.066,2.12,.32,.33,blue)
        }
        f.box((l+r)/2,h+.29,r-l,.1,.34,.35,steel)
      }
    }else{
      const span=(w-.6)/5
      for(let j=0;j<5;j++){
        const s=.3+span*(j+.5)
        ribbon(f,s,span-.57,top-2.98,2.08,lod)
        storefront(f,{center:s,width:span-.25,name:'',unsigned:true,source:building},grade(s),building.id+j,3.5,lod===0)
      }
    }
  }
  return true
}}

export const place:Place={name:'tenisna-retail',buildings:[[supermarket,shops],[arcade,shops]]}

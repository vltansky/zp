import {markDoor} from '../doorways.ts'
import {condenser} from '../fittings.ts'
import {Face} from '../masonry.ts'
import {annex,entrance,start} from './scenery/varusCentral.ts'
import type {BuildingHooks,Place} from './place.ts'

const trim=0xd44921,red=0xb72e21,metal=0x42393b,steel=0x655f5c,ivory=0xfff4d8,glass=0x526362

// The February opening photograph shows the projecting letters, three
// rails, the two vertical cooling units and the hours above the sliders.
function letters(f:Face,x:number,y:number,lod:number){
  if(lod<2){
    for(const dx of [-4.3,-2,0,2,3.7])f.box(x+dx,y,.05,1.94,.07,.08,steel,true)
    for(const h of [.89,1.24,1.56])f.box(x-.38,y+h,9.38,.052,.1,.12,steel,true)
  }
  for(const [i,c] of [...'VARUS'].entries()){
    const a=x-1.94+i*1.16
    f.text(c,a+.045,y+.55,2.26,.16,metal)
    f.text(c,a,y+.63,2.2,.21,ivory,true)
  }
  const a=x-3.72
  const green=0x74af24
  f.poly([a-.34,y+.66,.2],[a-.06,y+.59,.2],[a-.06,y+1.15,.2],[a-.77,y+1.38,.2],green)
  f.poly([a-.06,y+.59,.2],[a+.51,y+.78,.2],[a+.86,y+1.4,.2],[a+.08,y+1.18,.2],green)
  f.poly([a-.88,y+1.45,.2],[a,y+1.17,.2],[a+.88,y+1.45,.2],[a,y+1.88,.2],trim)
  f.poly([a-.88,y+1.45,.2],[a-.29,y+1.5,.2],[a-.45,y+1.88,.2],[a-.9,y+1.99,.2],trim)
  f.poly([a+.29,y+1.5,.2],[a+.88,y+1.45,.2],[a+.9,y+1.99,.2],[a+.45,y+1.88,.2],trim)
  f.poly([a-.46,y+1.73,.2],[a+.46,y+1.73,.2],[a+.025,y+2.31,.2],[a-.025,y+2.31,.2],trim)
}

const store:BuildingHooks={facade({building:{p},ring,b,bottom,top,lod,elevation}){
  if(p.length!==4||ring[0]!==p[3])return false
  for(const [i,a] of ring.entries()){
    if(i===2)continue
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,steel)
    f.box(w/2,top-.78,w,.78,.22,.25,metal,true)
    for(const h of [-.78,-.08])f.box(w/2,top+h,w,.08,.24,.26,trim,true)
    if(i)continue
    const x=entrance-start,g=elevation(f.x+x*f.u,f.z+x*f.v)
    for(const [left,right] of [[.32,x-2.51],[x+2.51,w-4.6]]){
      const n=Math.ceil((right-left)/1.64),width=(right-left)/n
      for(let j=0;j<n;j++){
        const c=left+(j+.5)*width
        f.pane(c,g+.36,width-.075,top-.82-g-.36,.046,4,glass)
        if(!lod)f.panel(c,g+2.12,width,.065,.076,ivory)
      }
      f.box((left+right)/2,g+.27,right-left,.09,.15,.14,steel,true)
    }
    f.box(x,g-.14,5.08,top-g-.64,.1,.12,red,true)
    for(let j=0;j<4;j++){
      const c=x+(j-1.5)*1.03
      f.panel(c,g,1.03,2.58,.14,ivory)
      f.pane(c,g+.05,.96,2.07,.16,4,glass)
      f.panel(c,g+2.19,.96,.35,.16,red)
    }
    f.text('07-23',x,top-.73,.82,.27,ivory,true)
    letters(f,x,top,lod)
    if(!lod)markDoor(f,'shop',x,g,{name:'Varus'})
    if(lod<2){
      for(const side of [-1,1]){
        f.box(x+side*3,g+1.23,.88,1.34,.41,.43,0xccc8be,true)
        for(const h of [1.29,1.94])condenser(f,x+side*3,g+h)
      }
      // The outdoor bank at the northwest end has three lower and two upper units.
      for(const h of [.34,1.12])for(let j=0;j<(h<1?3:2);j++)condenser(f,w-.8-j*1.03,g+h)
      for(const dx of [.29,3.43])f.box(w-dx,g,.065,2.53,.55,.08,metal,true)
      for(const h of [.16,1,1.84])f.box(w-1.86,g+h,3.2,.055,.55,.53,metal,true)
    }
  }
  return true
}}

export const place:Place={name:'varus-central',buildings:[[annex,store]]}

import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {troya} from './scenery/singleStoreyServices.ts'

const bronze=0x876439,rib=0x644928,white=0xe6e3d9,graphite=0x414149

// Barrel canopy over the white-framed door at the corner of the two drives.
function canopy(f:Face,x:number,y:number,lod:number){
  const n=lod===2?4:10
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n
    const l=x-Math.cos(a)*1.27,r=x-Math.cos(b)*1.27
    const h=y+.56*Math.sin(a),k=y+.56*Math.sin(b)
    f.poly([l,h,.03],[l,h,1.56],[r,k,1.56],[r,k,.03],graphite)
    f.poly([l,h,.03],[r,k,.03],[r,k,1.56],[l,h,1.56],graphite)
    if(!lod)f.poly([l,h-.05,1.56],[r,k-.05,1.56],[r,k,1.56],[l,h,1.56],0x737278)
  }
}

const pavilion:BuildingHooks={facade({building:{p},b,ring,bottom,top,lod,elevation}){
  if(p.length!==6||ring[0]!==p[5])return false
  for(const [i,a] of ring.entries()){
    if(a===p[3])continue // party wall
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(w/2,bottom,w,top-bottom,0,bronze)
    f.box(w/2,top-.07,w,.07,.06,.09,bronze,true)
    if(a!==p[0]&&a!==p[5])continue
    if(!lod)for(let s=.1;s<w;s+=.19)f.panel(s,bottom,.022,top-bottom-.07,.016,rib)
    if(a===p[5]){
      // Service door and vent facing the passage by 44-А.
      const y=grade(w*.69)
      f.panel(w*.69,y-.08,1.66,2.36,.04,graphite)
      f.panel(w*.69,y,1.53,2.22,.05,rib)
      if(!lod)f.box(w*.69-.57,y+.92,.055,.25,.13,.08,graphite,true)
      f.panel(w*.32,top-1.66,1.1,.34,.04,graphite)
      if(!lod)for(const h of [1.42,1.52,1.62])f.panel(w*.32,top-h,1,.03,.05,bronze)
      continue
    }
    const x=w-1.75,y=grade(x)+.04
    f.box(x,y-.12,1.56,2.46,.11,.12,white,true)
    for(const side of [-1,1]){
      f.pane(x+side*.35,y+.05,.63,2.16,.13,4,0x7b909b)
      if(!lod)f.box(x+side*.105,y+.8,.045,.6,.21,.09,white,true)
    }
    if(!lod)markDoor(f,'shop',x,y,{name:'Троя'})
    canopy(f,x,y+2.44,lod)
    f.box(w-.47,y+1.8,.63,.7,.1,.09,0xd86720,true)
    f.box(w-2.13,top,3.95,1,.085,.16,0xd75424,true)
    f.text('ТРОЯ',w-2.13,top+.07,.88,.11,0xc0cf62)
    // The rest of the row has a shaded opening and pale signboards.
    f.panel(5.6,grade(5.6)-.1,5.9,2.82,.04,0x483326)
    f.panel(7.72,grade(7.72),1.06,2.16,.055,0xa04221)
    f.box(4.7,top-1.22,6.8,1.13,.09,.1,0xd9a5ac,true)
    f.box(11.73,top-1.22,4.62,1.13,.09,.1,0xd3c8bf,true)
  }
  return true
}}

export const place:Place={name:'troya',buildings:[
  [troya.id,pavilion],
  [124790380,{upperBay:edge=>edge===7}]
]}

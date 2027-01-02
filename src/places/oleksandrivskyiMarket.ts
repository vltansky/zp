import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {rows} from './scenery/oleksandrivskyiMarket.ts'

const steel=0x63727b,frame=0xe1e0d6
function stalls({building,color,half,length,hall}:typeof rows[number]):BuildingHooks{
  return {replace({b,lod,elevation}){
    const [a,c,d,e]=building.p
    const f=new Face([(a[0]+e[0])/2,(a[1]+e[1])/2],[(c[0]+d[0])/2,(c[1]+d[1])/2],b)
    const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
    const count=Math.round(length/3.2),step=length/count
    const y=Math.max(...Array.from({length:count+1},(_,j)=>grade(j*step)))
    const top=y+(hall?3.85:2.65)
    if(hall){
      const low=Math.min(...building.p.map(p=>elevation(...p)))-.3
      f.box(length/2,low,length,top-low,half,2*half,0xbcb49f,true)
      f.box(length/2,top,length+.5,.15,half+.25,2*half+.5,color,true)
      return true
    }
    for(let j=0;j<count;j++){
      const x=(j+.5)*step,h=grade(x)
      f.box(x,h-.45,step,1.29,half,2*half,0xb3b9b9,true)
      f.box(x,h+.84,step,top-h-.84,.07,.14,0x4a5760,true)
      if(lod<2){
        f.box(x,h+.84,step,.075,half+.09,2*half+.18,frame,true)
        f.box(j*step+.04,h+.84,.08,top-h-.84,half-.12,2*half-.24,0x89999e,true)
      }
    }
    for(const side of [-1,1]){
      const edge=side*(half+.55)
      f.box(length/2,top-.24,length+.6,.25,edge+.03,.06,color,true)
      if(lod<2)for(let j=0;j<=count;j++){
        const h=grade(j*step)
        f.box(j*step,h-.22,.085,top-h+.22,side*half+.04,.085,frame,true)
        if(!lod)f.box(j*step,top-.09,.08,.09,side*half+.55,1.1,steel,true)
      }
    }
    const r=half+.55,spans=lod?2:6
    const roof=(z:number)=>top+.5*(1-(z/r)**2)
    for(let j=0;j<spans;j++){
      const z=r*(1-2*j/spans),q=r*(1-2*(j+1)/spans),end=length+.3
      f.poly([-.3,roof(z),z],[end,roof(z),z],[end,roof(q),q],[-.3,roof(q),q],color)
      f.poly([-.3,roof(q),q],[end,roof(q),q],[end,roof(z),z],[-.3,roof(z),z],steel)
      for(const x of [-.3,end]){
        const l=x<0?q:z,k=x<0?z:q
        f.poly([x,top-.24,l],[x,top-.24,k],[x,roof(k),k],[x,roof(l),l],color)
      }
    }
    return true
  }}
}
export const place:Place={name:'oleksandrivskyi-market',buildings:rows.map(r=>[r.building.id,stalls(r)] as const)}

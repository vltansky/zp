import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

const trim=0xe6dfce,wall=0xe5c4b7,metal=0x525b60
// The 2016 Ivanova view shows a broad drum, a narrower windowed lantern
// and a pointed metal cap. Keep the existing residential walls and shops.
export const place:Place={name:'motorobudivnykiv-tower',buildings:[[161851491,{
  facade({building,b,top,cap,lod}){
    if(building.p.length!==6)return false
    const [x,z]=building.p[1],cx=x+2.85,cz=z+2.47
    const ring=(radius:number):Point[]=>Array.from({length:12},(_,i)=>{
      const a=i*Math.PI/6
      return [cx+radius*Math.cos(a),cz-radius*Math.sin(a)]
    })
    const drum=(radius:number,low:number,high:number,tint:number,lit=false)=>{
      const p=ring(radius)
      for(const [i,a] of p.entries()){
        const f=new Face(a,p[(i+1)%p.length],b),w=f.length
        f.panel(w/2,top+low,w,high-low,0,tint)
        if(!lit||i%2)continue
        f.panel(w/2,top+low+.34,w*.72,high-low-.7,.045,metal)
        if(lod<2){
          f.pane(w/2,top+low+.45,w*.54,high-low-.92,.065,2,0x748086)
          f.box(.04,top+low,.13,high-low,.12,.15,trim)
        }
      }
      cap(b,p,top+high,tint)
    }
    drum(2.24,-.18,2.02,wall)
    drum(2.43,2.02,2.24,metal)
    drum(1.62,2.24,4.95,trim,true)
    drum(1.84,4.95,5.21,wall)
    const p=ring(1.93)
    for(const [i,a] of p.entries()){
      const f=new Face(a,p[(i+1)%p.length],b),m=f.length/2
      const tip:[number,number,number]=[m,top+6.55,-1.93*Math.cos(Math.PI/12)]
      f.poly([0,top+5.21,0],[f.length,top+5.21,0],tip,tip,metal)
    }
    new Face([cx-1,cz],[cx+1,cz],b).box(1,top+6.41,.105,1.74,.052,.105,metal,true)
    return false
  }
}]]}

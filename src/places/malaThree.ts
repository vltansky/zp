import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Mala 3. Follow the curved roof rather than the straight chord of the building.
// The player counted 13 entrances. Positions and sizes are approximate.
function middleLine(p:Point[]):Point[]{
  const outer=p.slice(1,18)
  const inner=[p[0],...p.slice(19).reverse()]
  return outer.map(([x,z])=>{
    let best=Infinity,px=x,pz=z
    for(let i=1;i<inner.length;i++){
      const [ax,az]=inner[i-1],[bx,bz]=inner[i],dx=bx-ax,dz=bz-az
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
      const qx=ax+t*dx,qz=az+t*dz,dist=(x-qx)**2+(z-qz)**2
      if(dist<best){best=dist;px=qx;pz=qz}
    }
    return [(x+px)/2,(z+pz)/2]
  })
}

export const place:Place={name:'mala-three',buildings:[
  [163557383,{facade({b,building,top,lod}){
    const line=middleLine(building.p),lengths=[0]
    for(let i=1;i<line.length;i++)
      lengths.push(lengths[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
    const total=lengths[lengths.length-1]
    for(let n=0;n<13;n++){
      const at=total*(n+.5)/13
      let i=1
      while(i<lengths.length-1&&lengths[i]<at)i++
      const [ax,az]=line[i-1],[bx,bz]=line[i]
      const t=(at-lengths[i-1])/(lengths[i]-lengths[i-1])
      const x=ax+t*(bx-ax),z=az+t*(bz-az)
      const f=new Face([x,z],[x+bx-ax,z+bz-az],b)
      f.box(0,top,3.4,1.9,1.4,2.8,0xa99f90,true)
      f.box(0,top+1.9,3.65,.18,1.53,3.06,0x77736e,true)
      if(lod===0)f.panel(0,top+.05,.9,1.7,1.415,0x66615c)
    }
    return false
  }}]
]}
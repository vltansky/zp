import {towerId} from './scenery/coastPlan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void
// Coursed grey-brown stone, a plain cornice, two rows of small square openings
// and a dark doorway towards the road, from the August 2016 panorama.
const tones=[0x8f7f69,0x857560,0x978872,0x8a7a64]
function draw(b:Batches,building:Building,elevation:Elevation,lod:number,cap:Cap){
  const p=building.p,n=p.length,h=11.4
  // The door side stands on the level footway, the river side drops away.
  const y=Math.max(...p.map(q=>elevation(...q))),low=Math.min(...p.map(q=>elevation(...q)))-.6
  for(let i=0;i<n;i++){
    const f=new Face(p[i],p[(i+1)%n],b),L=f.length,m=L/2,course=.62
    f.panel(m,low,L,y+h-low,0,0x8a7a66)
    if(lod<2)for(let k=0;k*course<h-.6;k++){
      const at=y+k*course,cut=(i+k)%2?.36:.64
      f.panel(L*cut/2,at+.02,L*cut-.03,course-.05,.02,tones[(i*3+k*5)%4])
      f.panel(L*(1+cut)/2,at+.02,L*(1-cut)-.03,course-.05,.02,tones[(i*5+k*3+1)%4])
    }
    f.box(m,y+h-.5,L+.09,.5,.12,.14,0x9d8d77)
    if(lod===2)continue
    if(i%3===0)for(const at of [6.2,9.1])f.box(m,y+at,.62,.62,.05,.05,0x25231f)
    if(-f.v<-.9){f.box(m,y,1.3,2.5,.07,.08,0x1f1d1a);f.box(m,y+2.5,1.42,.3,.12,.16,0x8d7d68)}
  }
  cap(b,p,y+h+.1,0x7b766c)
}
export const place:Place={name:'bridgeTower',buildings:[
  [towerId,{replace:({b,building,elevation,lod,cap})=>{draw(b,building,elevation,lod,cap);return true}}],
]}

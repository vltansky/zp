import {haltId} from '../centre/worksPlan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Station building of the stop «174 км»: whitewashed walls under a deep dark
// red fascia, with folding grilles over the openings.
export const place:Place={name:'halt174',buildings:[[haltId,{replace:({b,building,elevation,lod})=>{
  let p=building.p
  const turn=p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-u*z},0)
  if(turn>0)p=[...p].reverse()
  const g=p.map(q=>elevation(...q)),low=Math.min(...g)-.3,y=Math.max(...g)+.1,h=3.1
  const fs=p.map((q,i)=>new Face(q,p[(i+1)%p.length],b))
  for(const [i,f] of fs.entries()){
    const L=f.length,D=fs[(i+1)%fs.length].length
    f.panel(L/2,low,L,y+h-low,0,0xd9d8d2)
    f.box(L/2,y+h-.1,L+1.6,1,.8,.9,0x7c2523)
    f.poly([L+.8,y+h-.1,-.1],[-.8,y+h-.1,-.1],[-.8,y+h-.1,.8],[L+.8,y+h-.1,.8],0x4a3b38,.6)
    if(i===0)f.poly([-.7,y+h+.8,.7],[L+.7,y+h+.8,.7],[L+.7,y+h+.8,-D-.7],[-.7,y+h+.8,-D-.7],0x6b6660)
    if(L<10)continue
    for(let k=0,n=Math.floor(L/6.5);k<n;k++){
      const x=(k+.5)*L/n
      if(k%3===1){
        f.box(x,y,2.4,2.5,.04,.04,0x2b2d2e)
        if(!lod)for(let q=0;q<8;q++)f.box(x-1.1+q*.31,y,.04,2.45,.07,.03,0x55585a)
      }else f.pane(x,y+1.1,1.5,1.2,.04,2+k%5,0x7f8d94)
    }
  }
  return true
}}]]}

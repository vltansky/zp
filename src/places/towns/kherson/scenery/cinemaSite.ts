import type {Group} from 'three'
import type {World} from '../../../../geography.ts'
import {Face,batches} from '../../../../masonry.ts'
import type {Scene} from '../../scene.ts'
import {planBox,spot,type Plot} from '../parts/paving.ts'

// The cinema was a building site in 2016. The fence line is estimated: it keeps the pavement free.
const plot:Plot={x:28290.74,z:-23425.79,u:-.3728,v:-.92791}
const x0=-1.5,x1=29.7,front=6.5,sheet=0xaab2b6,post=0x6f777c
const runs=[[[x0,0],[x0,front]],[[x0,front],[x1,front]],[[x1,front],[x1,0]]] as const

function fence(w:World,out:Group){
  const layers=batches()
  for(const [a,b] of runs){
    const n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/2.4)
    for(let i=0;i<n;i++){
      const at=(k:number)=>spot(plot,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n),p=at(i),q=at(i+1)
      const f=new Face([...p],[...q],layers),y=Math.min(w.ground(...p),w.ground(...q)),l=f.length
      f.box(l/2,y-.2,l,2.25,.02,.04,sheet,true)
      for(let x=.12;x<l;x+=.24)for(const d of [.045,-.025])f.box(x,y+.05,.1,1.95,d,.03,0x9aa3a8,true)
      f.box(.03,y-.2,.1,2.4,.05,.1,post,true)
    }
  }
  for(const layer of Object.values(layers))layer.add(out,true)
}

export const scene:Scene={name:'kherson-cinema-site',points:[[...spot(plot,x0,0)],[...spot(plot,x1,0)],[...spot(plot,x0,front)],[...spot(plot,x1,front)]],margin:3,solids:[
  planBox('scene/cinema-site/front',plot,x0,x1,front-.1,front+.1),
  planBox('scene/cinema-site/left',plot,x0-.1,x0+.1,0,front),
  planBox('scene/cinema-site/right',plot,x1-.1,x1+.1,0,front),
],draw(w,_s,out){fence(w,out)}}

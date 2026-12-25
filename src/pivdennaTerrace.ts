import {detailFrame} from './detailPlay.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'

// Beer terraces along Південноукраїнська, 4, read from the August 2016 street
// panorama (issue #66). Lengths follow the picture to about a metre, the
// tables inside are a guess. See docs/places/pivdennoukrainska-4.md.
const host=47497951
const corner:Point=[822.33,-69.87],far:Point=[798.05,-39.85]
const canvas=0x8f9a8c,frame=0x3c5a48,timber=0x3a3029,box=0x4c4238,cream=0xd8cfb4
// Metres from the north corner of the house along its street wall.
const tents=[{from:.6,to:9.4,depth:3.4},{from:10.6,to:25.6,depth:4.2}]
const opening=1.5

export function pivdennaTerrace(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  if(lod===2||!w.city.buildings.some(b=>b.id===host))return
  const length=Math.hypot(far[0]-corner[0],far[1]-corner[1])
  const du=(far[0]-corner[0])/length,dv=(far[1]-corner[1])/length
  // In the frame below v points from the wall to the road.
  const nx=dv,nz=-du
  for(const {from,to,depth} of tents){
    const s=(from+to)/2,span=to-from,half=span/2
    const p:Point=[corner[0]+du*s+nx*depth/2,corner[1]+dv*s+nz*depth/2]
    if(Math.floor(p[0]/size)!==c.i||Math.floor(p[1]/size)!==c.j)continue
    const {block,rod,ground,shadow}=detailFrame(batch,p,Math.atan2(-nx,nz),w.height)
    const at=(u:number,v:number):Point=>[p[0]+u*nz+v*nx,p[1]-u*nx+v*nz]
    const back=-depth/2+.08,front=depth/2-.06,low=ground(0,front)+2.3,high=low+.62
    const solid=(u:number,v:number,r:number)=>{const [x,z]=at(u,v);blocks.push([x,z,r])}
    for(let i=0;i<4;i++){
      const t=(i+.5)/4,v=back+(front+.35-back)*t
      block([0,high-(high-low)*t,v],span+.3,.17,(front+.35-back)/4+.02,canvas)
    }
    block([0,low-.14,front+.34],span+.32,.3,.03,0x7d897b)
    const posts=Math.round(span/2.5)
    for(let i=0;i<=posts;i++){
      const u=-half+span*i/posts
      rod([u,ground(u,front),front],[u,low+.05,front],.08,frame)
      solid(u,front,.1)
    }
    for(let i=0;i<posts;i++){
      const u=-half+span*(i+.5)/posts,width=span/posts-.12
      // One bay in the middle stays open as the way in.
      if(i===Math.floor(posts/2)&&width>opening)continue
      const g=ground(u,front)
      block([u,g+.44,front],width,.88,.07,timber)
      block([u,g+.72,front+.22],width-.2,.3,.34,box)
      if(!lod)for(const k of [-.32,0,.32])block([u+k*width,g+.92,front+.22],.5,.13,.26,k?0x4b6b34:0x5d7a3c)
      if(i%2)block([u,g+.4,front+.41],.5,.5,.04,cream)
      for(const k of [-.33,0,.33])solid(u+k*width,front,.34)
      if(lod)continue
      // Tables with benches stand across the terrace.
      const f=ground(u,0)
      block([u,f+.74,-.1],1.1,.06,depth-1.7,0x5c4a38)
      block([u,f+.37,-.1],.1,.74,.5,timber)
      for(const e of [-.82,.82])block([u+e,f+.43,-.1],.32,.06,depth-1.7,0x5c4a38)
    }
    if(!lod)shadow(0,0,span,depth)
  }
}

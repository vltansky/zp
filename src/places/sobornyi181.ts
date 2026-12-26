import {Face,type Vertex} from '../masonry.ts'
import type {Place} from './place.ts'
import {axis,fanatskaReturn,front,piers,posts,rails,rear} from './entrances/sobornyi181.ts'

const marble=0xe6e4dc,iron=0x5b4f43

// The centre barrel springs above two lower curved wings. Close the
// underside separately so the roof also reads from inside the terrace.
function canopy(f:Face,y:number,lod:number){
  const n=lod===2?4:10
  const curve=(x:number,h:number)=>{
    const a=f.length+axis+x,b=y+h
    return (d:number,dy=0):Vertex=>[a,b+dy,d]
  }
  const section=(i:number)=>{
    const angle=Math.PI*i/n
    return curve(-1.8*Math.cos(angle),3.43+1.35*Math.sin(angle))
  }
  const band=(left:ReturnType<typeof curve>,right:ReturnType<typeof curve>)=>{
    const a=front+.22,b=rear-.22
    f.poly(left(a),right(a),right(b),left(b),0xe0e5de)
    f.poly(left(b,-.06),right(b,-.06),right(a,-.06),left(a,-.06),0xb6b7a9)
    f.poly(left(a,-.08),right(a,-.08),right(a),left(a),iron)
    f.poly(right(b,-.08),left(b,-.08),left(b),right(b),iron)
    if(lod<2)for(let i=0;i<=4;i++){
      const d=a+(b-a)*i/4
      f.poly(left(d,.012),right(d,.012),right(d-.05,.012),left(d-.05,.012),0x9da59e)
    }
  }
  for(let i=0;i<n;i++)band(section(i),section(i+1))
  // The lettering on the yellow panel is unresolved in the July 2015 view.
  const centre=f.length+axis
  f.box(centre,y+3.19,2.18,.08,front+.13,.09,iron,true)
  f.box(centre,y+3.24,2.1,.69,front+.16,.08,0xd3b731,true)
  for(const side of [-1,1]){
    if(lod<2){
      f.box(centre+side*1.04,y+3.26,.045,.82,front+.07,.05,iron,true)
      for(const h of [2.69,3.02]){
        const span=2.84*Math.sqrt((3.43-h)/.98)
        f.box(centre+side*(1.8+span/2),y+h,span,.046,front+.04,.05,iron,true)
      }
    }
    // Scalloped fabric along the street-facing eave, visible from both sides.
    const edge=centre+side*4.64
    const a=front+.22,b=rear-.22
    f.box(edge,y+2.32,.032,.13,a,a-b,0xe0e5de,true)
    if(!lod)for(let i=0;i<28;i++){
      const d=a-(a-b)*i/28,step=(a-b)/28
      const hem=(t:number,h:number):Vertex=>[edge,y+h,d-t*step]
      const l=hem(0,2.32),r=hem(1,2.32),p=hem(.72,2.24),q=hem(.28,2.24)
      f.poly(l,r,p,q,0xe0e5de)
      f.poly(q,p,r,l,0xe0e5de)
    }
    const wing=(t:number)=>curve(side*(1.8+2.84*t),3.43-.98*t*t)
    for(let i=0;i<n/2;i++){
      const a=wing(i*2/n),b=wing((i+1)*2/n)
      if(side===1)band(a,b)
      else band(b,a)
    }
    for(const dx of [1.8,4.45])f.box(f.length+axis+side*dx,y+(dx===1.8?3.29:2.36),.15,.16,front+.22,front-rear+.44,iron,true)
  }
}

export const place:Place={
  name:'sobornyi-pavilions',
  buildings:[[fanatskaReturn,{facade:({building,b,elevation,lod})=>{
    const f=new Face(building.p[2],building.p[1],b)
    const grade=(x:number,d:number)=>elevation(f.x+(f.length+x)*f.u-d*f.v,f.z+(f.length+x)*f.v+d*f.u)
    const y=grade(axis,(front+rear)/2)
    canopy(f,y,lod)
    for(const [x,d,w,t] of posts){
      const base=grade(x,d)-.1
      f.box(f.length+x,base,w,y-base+(Math.abs(x-axis)<2?3.43:2.48),d+t/2,t,iron,true)
    }
    for(const [s,d,size] of piers){
      const x=f.length+s
      f.box(x,y-.12,size,1.18,d+size/2,size,marble,true)
      if(lod<2){
        f.box(x,y+1.06,.51,.08,d+.255,.51,marble,true)
        f.box(x,y,.5,.19,d+.25,.5,marble,true)
      }
    }
    for(const [x,d,w,t] of rails){
      const along=w>t
      const length=Math.max(w,t),count=Math.round(length/(lod===2?.52:.29))
      f.box(f.length+x,y-.22,w,.38,d+t/2,t,marble,true)
      f.box(f.length+x,y+.9,w,.13,d+t/2,t,marble,true)
      for(let i=0;i<count;i++){
        const offset=length*((i+.5)/count-.5)
        const a=f.length+x+(along?offset:0),depth=d+(along?0:offset)
        f.box(a,y+.16,.088,.74,depth+.044,.088,marble,true)
        if(!lod)f.box(a,y+.24,.15,.26,depth+.075,.15,marble,true)
      }
    }
    return false
  }}]]
}

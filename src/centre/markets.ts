import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {fair,fairStalls,flowerPosts,market,marketSize} from './plan.ts'

const round=new T.CylinderGeometry(.5,.5,1,8),bucket=new T.CylinderGeometry(.5,.38,1,8)
const bloom=new T.IcosahedronGeometry(.5,0)
const canvas=new T.MeshStandardMaterial({roughness:.95,side:T.DoubleSide})

/** Unit tent roof: eaves at y 0, ridge along z at y 1, with the gables closed. */
function gable(hip:number){
  const a=[-.5,0,.5],b=[.5,0,.5],c=[.5,0,-.5],d=[-.5,0,-.5],f=[0,1,.5-hip],k=[0,1,hip-.5]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([b,c,k,b,k,f,d,a,f,d,f,k,a,b,f,c,d,k].flat(),3))
  g.computeVertexNormals()
  return g
}
const tent=gable(0),pavilion=gable(.5)
/** Unit strip of scalloped edge, hanging from y 0. */
const scallop=(()=>{
  const n=7,points:number[]=[]
  for(let i=0;i<n;i++){
    const l=i/n-.5,r=(i+1)/n-.5,m=(l+r)/2
    points.push(l,-.45,0,r,-.45,0,r,0,0,l,-.45,0,r,0,0,l,0,0,l,-.45,0,m,-1,0,r,-.45,0)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.computeVertexNormals()
  return g
})()
const petals=[0xc2273b,0xe8e3da,0xe7b52c,0xd66f9c,0x8d55a6,0xe07a35]

export function flowers(w:World,s:Site){
  const {width:W,depth:D}=marketSize,u=market(1,0),o=market(0,0),yaw=Math.atan2(o[1]-u[1],u[0]-o[0])
  const y=w.ground(...market(W/2,6)),grey=0x737776,post=0x6d2622
  const floor=(a:number,b:number)=>w.ground(...market(a,b))-y
  s.at(o[0],y,o[1],yaw)
  const pole=(a:number,b:number)=>{const g=floor(a,b);s.put(a,(2.45+g)/2,b,.09,2.45-g,.09,post,round)}
  // Tents along the street, gables to the buyers, a gap for the way in.
  for(const [i,a] of flowerPosts.entries()){
    pole(a,.1);pole(a,3)
    const next=flowerPosts[i+1]
    if(next===undefined||i===3)continue
    const m=(a+next)/2,l=next-a
    s.put(m,2.42,1.5,l,.85,3.3,grey,tent,canvas)
    s.put(m,2.45,-.16,l,.3,1,0xe6e5e0,scallop,canvas)
  }
  s.put(8.75,2.75,.1,2.4,.5,.06,0x7c2b26)
  // A row on each side with a canvas wall to the outside.
  for(const [edge,inner,side] of [[.1,2.7,1],[W-.1,W-2.7,-1]] as const){
    const m=(edge+inner)/2,length=D-3.2,mid=(D+3.2)/2
    s.put(m,2.42,mid,2.8,.8,length,grey,tent,canvas)
    const g=floor(edge,mid)-.5
    s.put(edge,(2.45+g)/2,mid,.04,2.45-g,length,0x6b6f6e)
    for(let i=0;i<=4;i++)pole(inner,3.2+i*length/4)
    for(let i=0;i<4;i++)s.put(inner+side*.02,2.45,3.2+(i+.5)*length/4,length/4,.3,1,0xe6e5e0,scallop,canvas,Math.PI/2)
    // Stepped benches with buckets of cut flowers.
    for(let i=0;i<9;i++){
      const t=4+i*1.55
      if(t>D-.6)break
      for(const [k,h] of [[.45,.62],[1.05,.3]]){
        const x=edge+side*k,f=floor(x,t)
        s.put(x,f+h/2,t,.55,h,1.45,0x74604d)
        for(let n=0;n<3;n++){
          const z=t-.48+n*.48,tint=petals[(i*2+n+(k>1?3:0)+(side>0?1:0))%petals.length]
          s.put(x,f+h+.16,z,.3,.32,.3,n%2?0x3d5f77:0x2f3135,bucket)
          s.put(x,f+h+.4,z,.34,.3,.34,0x3f6b35,bloom,undefined,n)
          for(let q=0;q<3;q++)s.put(x+.13*Math.sin(q*2.1+i),f+h+.53+.04*q,z+.13*Math.cos(q*2.1+i),.2,.17,.2,tint,bloom,undefined,q+i)
        }
      }
    }
  }
}

export function weekend(w:World,s:Site){
  const a=fair(0,0),b=fair(1,0),yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  const roofs=[0x2f6f9f,0xd9d6cc,0x3d7a4a,0xa83a32,0xd9d6cc]
  for(const [i,f] of fairStalls.entries()){
    if(!f.tent)continue
    const [x,z]=fair(f.s,f.t),y=w.ground(x,z)
    s.at(x,y,z,yaw)
    for(const [u,v] of [[-1.4,-1.1],[1.4,-1.1],[-1.4,1.1],[1.4,1.1]])s.put(u,1.1,v,.045,2.3,.045,0xd5d8da,round)
    s.put(0,2.2,0,3,.75,2.4,roofs[i%5],pavilion,canvas)
    for(const d of [-1,1])s.put(0,2.22,d*1.2,3,.24,1,roofs[i%5],scallop,canvas)
  }
}

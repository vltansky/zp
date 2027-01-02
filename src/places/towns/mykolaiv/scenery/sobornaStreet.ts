import * as T from 'three'
import {ball} from '../parts/lamp.ts'
import {flowers,plane} from '../parts/planting.ts'
import {Paving,slabs,toCarriageway} from '../parts/paving.ts'
import type {Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The axis of pedestrian Соборна, from Адміральська to Центральний.
const axis:Point[]=[[26066.89,-13951.11],[26010.17,-13820.36],[25953.82,-13690.56],[25898.19,-13565.18],[25842.87,-13436.49],
  [25785.69,-13307.03],[25733.75,-13189.2],[25675.42,-13066.51],[25667.57,-13050.31]]
const reach=24,row=2.5,parkFrom=905
const graphite=0x35383a,oak=0x9a6a3c,granite=0xaaa39a,steel=0xb4b8ba
const post=new T.CylinderGeometry(.5,.5,1,10)

const lengths=axis.slice(1).map((p,i)=>Math.hypot(p[0]-axis[i][0],p[1]-axis[i][1]))
const total=lengths.reduce((a,b)=>a+b)
function along(d:number){
  let i=0
  while(i<lengths.length-1&&d>lengths[i])d-=lengths[i++]
  const a=axis[i],b=axis[i+1],t=d/lengths[i],u=(b[0]-a[0])/lengths[i],v=(b[1]-a[1])/lengths[i]
  const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
  return {x,z,yaw:Math.atan2(u,v),to:(q:number):Point=>[x-v*q,z+u*q]}
}

const scene:Scene={name:'mykolaivSobornaStreet',points:axis,margin:30,*draw(w,s,out){
  const sides=[-1,1] as const,rows=Math.ceil(total/row)
  // How far the walk reaches at each row: up to the house fronts, and not
  // into the yards that open between them.
  const width=sides.map(side=>Array.from({length:rows+1},(_,k)=>{
    const p=along(Math.min(total,k*row))
    for(let q=3;q<=reach;q+=.5)if(w.wall(...p.to(side*q),.05))return q+.3
    return k*row>parkFrom?9:side<0?17:16
  }))
  yield
  const even=width.map(line=>line.map((q,k)=>{
    const near=line.slice(Math.max(0,k-2),k+3).sort((a,b)=>a-b)
    return Math.min(q,near[2])
  }))
  let paving=new Paving(w)
  for(let k=0;k<rows;k++){
    const a=along(k*row),b=along(Math.min(total,(k+1)*row))
    for(const [i,side] of sides.entries()){
      const n=6
      for(let j=0;j<n;j++){
        const at=(p:typeof a,m:number,f:number)=>p.to(side*even[i][m]*f/n)
        const quad=[at(a,k,j),at(a,k,j+1),at(b,k+1,j+1),at(b,k+1,j)] as const
        if(quad.some(p=>toCarriageway(w,...p)<2.4))continue
        paving.quad(...quad)
      }
    }
    // One mesh per block keeps the far blocks out of the picture.
    if(k%50===49||k===rows-1){
      out.add(paving.mesh(slabs))
      paving=new Paving(w)
      yield
    }
  }
  const clear=(p:Point,r:number)=>toCarriageway(w,...p)>4+r&&!w.wall(...p,r)
  for(let d=6;d<total-6;d+=9){
    const p=along(d),k=Math.round(d/9)
    // The stock street plan already plants the first block.
    for(const side of sides)if(d>150&&d<parkFrom){
      const spot=p.to(side*9.5)
      if(clear(spot,2.6))plane(s,spot[0],w.ground(...spot),spot[1],11+(k*7+side*3)%5*.7,k*1.7+side)
    }
    for(const side of sides){
      const spot=p.to(side*6.4)
      if(!clear(spot,1.6))continue
      const y=w.ground(...spot)
      s.at(spot[0],y,spot[1],p.yaw)
      if(k%3===0){
        // Beds in a low granite kerb.
        for(const u of [-1,1]){
          s.put(u*.95,.12,0,.16,.42,5.2,granite)
          s.put(0,.12,u*2.6,2.06,.42,.16,granite)
        }
        s.put(0,.1,0,1.8,.34,5.1,0x4a3b2c)
        flowers(s,4.8,1.5,()=>.24,k%2?[0xd8263c,0xf2b63a]:[0xe7e2ea,0xc23a7a])
      }else if(k%3===1){
        for(const u of [-.8,.8]){
          s.put(0,.22,u,.5,.44,.08,graphite)
          s.put(side*.27,.62,u,.07,.5,.07,graphite)
        }
        for(const u of [-.17,0,.17])s.put(u,.47,0,.13,.05,1.95,oak)
        for(const v of [.66,.84])s.put(side*.3,v,0,.05,.13,1.95,oak)
      }else if(k%2){
        s.put(0,.25,0,.28,.5,.28,graphite,post)
        s.put(0,2,0,.11,4,.11,graphite,post)
        for(const u of [-.45,.45]){
          s.bar(0,3.7,0,u,3.95,0,.05,graphite)
          ball(s,u,4.15,0,.38)
        }
      }else{
        // Lightboxes on a grey foot, left without posters.
        s.put(0,.45,0,.3,.9,.9,steel)
        s.put(0,1.85,0,.2,1.95,1.4,steel)
        for(const u of [-.11,.11])s.put(u,1.85,0,.02,1.75,1.2,k%4?0xdfe5e6:0x3f6f9c)
      }
    }
    if(k%15===0)yield
  }
}}
export {scene}

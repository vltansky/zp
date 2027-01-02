import * as T from 'three'
import type {Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The engine draws the deck, its rails and the trolley wires. The orange
// poles with their long arms are what tells this bridge from the others.
const road=52136681,spacing=42
const line:Point[]=[[25862.79,-14743.91],[25850.64,-14732.28],[25824.57,-14702.82],[25796.72,-14667.1],[25771.81,-14627.72],
  [25756.73,-14600.53],[25624.29,-14320.96]]
const orange=0xd9622b,wire=0x2b2d2f,lamp=0xd9dcd8,blue=0x2d5c8a,white=0xe4e6e3
const tube=new T.CylinderGeometry(.5,.5,1,10)

const scene:Scene={name:'mykolaivIngulBridge',points:line,margin:12,draw(w,s){
  const total=line.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-line[i][0],p[1]-line[i][1]),0)
  const n=Math.floor((total-16)/spacing)
  for(let k=0;k<=n;k++){
    let d=8+k*(total-16)/n,i=0
    for(;;i++){
      const len=Math.hypot(line[i+1][0]-line[i][0],line[i+1][1]-line[i][1])
      if(d<=len||i===line.length-2)break
      d-=len
    }
    const a=line[i],b=line[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.min(1,d/len)
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
    const edge=[...w.near(x,z).edges].find(e=>e.r.id===road)
    if(!edge)continue
    const half=edge.r.w/2+1.42,y=w.ground(x,z)
    // Local x crosses the road, local z runs along it.
    s.at(x,y,z,Math.atan2(b[0]-a[0],b[1]-a[1]))
    for(const side of [-1,1]){
      const u=side*half
      s.put(u,5.1,0,.24,10.4,.24,orange,tube)
      s.put(u,.35,0,.36,.7,.36,orange,tube)
      // Arms stay above the trolley wires.
      s.bar(u,6.9,0,side*.9,6.9,0,.11,orange,tube)
      s.bar(u,8.3,0,side*1.6,6.95,0,.035,wire)
      s.put(side*1.9,8.28,0,.34,.26,.34,lamp)
      if(k%2)continue
      const sign=side<0?blue:white,h=side<0?1.9:2.5
      s.put(u,4.1,0,1.3,h,.14,0x8b8f90)
      for(const f of [-1,1])s.put(u,4.1,f*.08,1.16,h-.14,.02,sign)
    }
    s.bar(-half,8.5,0,half,8.5,0,.03,wire)
  }
}}
export {scene}

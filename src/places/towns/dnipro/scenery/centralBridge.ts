import * as T from 'three'
import type {Edge,World} from '../../../../geography.ts'
import type {Point} from '../../../../types.ts'
import type {Scene} from '../../scene.ts'

// The engine draws the carriageways, railings and paired piers of the Central
// Bridge. This adds only what hangs outside the drivable deck: girders that
// deepen towards each pier, cutwaters and lamp masts.
// Inside the river outline World.height() gives the water surface, not the bed.
const ids=[27015123,32301175],water=14.5
const concrete=0x9a9890,pale=0xb8b5ac,steel=0x6a6d70
const routes:Point[][]=[[[29480.9,-1624.86],[29189.09,-991.01],[28858.43,-278.69]],[[28871.62,-273.53],[29493.79,-1620.08]]]

function spans(w:World){
  const found=new Set<Edge>()
  for(const line of routes)for(let i=0;i+1<line.length;i++){
    const [a,b]=[line[i],line[i+1]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12)
    for(let k=0;k<=n;k++)for(const e of w.near(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n).edges)if(ids.includes(e.r.id))found.add(e)
  }
  return [...found]
}

/** A thin curved web under each edge of the slab, lower edge following the haunch. */
function webs(w:World,e:Edge,pos:number[]){
  const {a,b,len,r}=e,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,n=Math.ceil(len/6)
  const quad=(p:T.Vector3,q:T.Vector3,s:T.Vector3,t:T.Vector3)=>{for(const v of [p,q,s,p,s,t])pos.push(v.x,v.y,v.z)}
  const section=(k:number,side:number)=>{
    const d=len*k/(n*2),x=a[0]+ux*d,z=a[1]+uz*d,deck=Math.max(w.height(x,z),w.deck(e,d/len)+.14)
    // Piers stand in the middle of every fifth 6 m segment, as in bridgeDeck.ts.
    const j=d/len*n-2.5,far=Math.min(1,Math.abs(j-Math.round(j/5)*5)/2.5),ground=w.height(x,z)
    // Streets on the quays keep their headroom.
    const room=ground>water+.2?deck-ground-5.2:9,deep=Math.max(.95,Math.min(room,1.15+2.5*(1-far)**2))
    const at=(o:number,y:number)=>new T.Vector3(x-uz*o,y,z+ux*o),o=side*(r.w/2+.2),i=side*(r.w/2-.4)
    return {top:at(o,deck-.7),low:at(o,deck-deep),back:at(i,deck-.7),under:at(i,deck-deep),clear:deck-ground}
  }
  for(const side of [-1,1])for(let k=0;k<n*2;k++){
    const p=section(k,side),q=section(k+1,side)
    if(Math.min(p.clear,q.clear)<1.6)continue
    const [s,t]=side<0?[p,q]:[q,p]
    quad(s.low,t.low,t.top,s.top);quad(t.under,s.under,s.back,t.back);quad(s.under,t.under,t.low,s.low)
  }
}

export const scene:Scene={name:'dnipro-central-bridge',points:routes.flat(),margin:25,*draw(w,s,out){
  const pos:number[]=[],nose=new T.CylinderGeometry(.5,.5,1,12)
  for(const e of spans(w)){
    webs(w,e,pos)
    const {a,b,len,r}=e,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,n=Math.ceil(len/6),yaw=-Math.atan2(uz,ux)
    for(let j=2;j<n;j+=5){
      const d=(j+.5)*len/n,x=a[0]+ux*d,z=a[1]+uz*d,bed=w.height(x,z),deck=w.deck(e,d/len)
      if(bed<water+.2&&deck-water>3.5){
        const low=water-3,high=water+1.1,half=r.w*.34+.6
        s.at(x,0,z,yaw)
        s.put(0,(low+high)/2,0,2.2,high-low,2*half,pale)
        for(const t of [-half,half])s.put(0,(low+high)/2,t,2.2,high-low,2.2,pale,nose)
      }
      // Masts stand outside the railing on the outer side of each carriageway.
      if(deck-bed<1.5)continue
      // The two carriageways are mapped in opposite directions, so one side fits both.
      const o=r.w/2+1.85
      s.at(x,deck,z,yaw)
      s.put(0,-.3,o-.1,.5,.5,.6,concrete)
      s.bar(0,-.3,o,0,9.6,o,.17,steel)
      s.bar(0,9.5,o,0,10.1,o-2.6,.1,steel)
      s.put(0,10.1,o-2.9,.3,.14,.8,0xd9dcda)
    }
    yield
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:concrete,roughness:.9}))
  mesh.receiveShadow=true
  out.add(mesh)
}}

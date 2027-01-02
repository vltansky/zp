import * as T from 'three'
import type {Edge,World} from '../../../../geography.ts'
import {railSupport} from '../../../../railCollision.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'

// The railway bridge of 1914-1932, colours and bays from a 2020 photo. The
// engine draws the track slab and a pier every 18 m, and its deck lies about
// half as high above the water as the real one. So the arches keep their
// proportion, not their 45 m span, and spring from the engine's own piers.
const id=27831123,water=14.5,half=3.1
const ochre=0xa8946a,pale=0xbfb08c,rust=0x6a5f4d,steel=0x53585a
const line:Point[]=[[30662.01,774.44],[30678.46,726.79],[30695.41,683.81],[30737.1,590.62],[30772.7,513.03],[30789.17,477.6],
  [30818.31,417.48],[30853.79,358.63],[30883.39,319.05],[30931.92,264.11],[31114.57,64.62],[31169.71,3.56],[31223.58,-54.44],
  [31280.76,-116.82],[31321.46,-162.29]]
// Between these stations the piers stand beside the embankment roads and stay as
// narrow as the engine's own, or the arches would come down on the carriageway.
const narrow=(s:number)=>s>50&&s<135?1.75:half
// Piers that stand on dry land: x, z and the direction of the track there.
const landPiers:[number,number,number,number][]=[
  [30670.24,750.62,0.326,-0.945],
  [30675.72,734.73,0.326,-0.945],
  [30681.64,718.73,0.367,-0.930],
  [30687.99,702.61,0.367,-0.930],
  [30694.35,686.50,0.367,-0.930],
  [30698.88,676.04,0.408,-0.913],
  [30705.83,660.51,0.408,-0.913],
  [30712.78,644.98,0.408,-0.913],
  [30792.81,470.09,0.436,-0.900],
  [30800.10,455.06,0.436,-0.900],
]

function track(w:World){
  const found=new Set<Edge>()
  for(const [i,a] of line.entries()){
    const b=line[i+1]??a,n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12)+1
    for(let k=0;k<=n;k++)for(const e of w.near(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n).edges)if(e.r.id===id)found.add(e)
  }
  return [...found].sort((a,b)=>a.start-b.start)
}

type Pier={s:number;x:number;z:number;u:number;v:number;deck:number;bed:number}
/** The same panels that bridgeDeck.ts gives a pier. */
function piers(w:World,edges:Edge[]){
  const out:Pier[]=[]
  for(const e of edges){
    const n=Math.ceil(e.len/6),u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
    for(let j=0;j<n;j++){
      const f=(j+.5)/n,x=e.a[0]+f*e.len*u,z=e.a[1]+f*e.len*v,deck=w.railHeight(e,f),bed=w.height(x,z)
      if(railSupport(w.near(x,z),e,j,[x,z],deck-bed)==='pier')out.push({s:e.start+f*e.len,x,z,u,v,deck,bed})
    }
  }
  return out
}

/** Sweeps rectangular sections along the track, so nothing opens at a bend. */
class Sweep {
  pos:number[]=[]
  col:number[]=[]
  w:World
  edges:Edge[]
  constructor(w:World,edges:Edge[]){this.w=w;this.edges=edges}
  at(s:number){
    const i=Math.max(0,this.edges.findIndex(e=>s<=e.start+e.len+1e-6)),e=this.edges[i],t=Math.max(0,Math.min(1,(s-e.start)/e.len))
    let u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
    const o=t<1e-4?this.edges[i-1]:t>1-1e-4?this.edges[i+1]:undefined
    if(o){
      u+=(o.b[0]-o.a[0])/o.len;v+=(o.b[1]-o.a[1])/o.len
      const l=Math.hypot(u,v);u/=l;v/=l
    }
    return {x:e.a[0]+(e.b[0]-e.a[0])*t,z:e.a[1]+(e.b[1]-e.a[1])*t,u,v,deck:this.w.railHeight(e,t)}
  }
  /** Stations at most `step` apart, with one on every bend between them. */
  stations(from:number,to:number,step:number){
    const cuts=[from,...this.edges.map(e=>e.start).filter(s=>s>from+.05&&s<to-.05),to],out=[from]
    for(let i=1;i<cuts.length;i++){
      const n=Math.ceil((cuts[i]-cuts[i-1])/step)
      for(let k=1;k<=n;k++)out.push(cuts[i-1]+(cuts[i]-cuts[i-1])*k/n)
    }
    return out
  }
  run(stations:number[],section:(s:number,deck:number)=>[y0:number,y1:number],left:number,right:number,color:number){
    const c=new T.Color(color),rings=stations.map(s=>{
      const p=this.at(s),[y0,y1]=section(s,p.deck)
      const v=(o:number,y:number)=>[p.x-p.v*o,y,p.z+p.u*o]
      return [v(left,y0),v(right,y0),v(right,y1),v(left,y1)]
    })
    const quad=(a:number[],b:number[],d:number[],e:number[])=>{
      for(const p of [a,b,d,a,d,e]){this.pos.push(p[0],p[1],p[2]);this.col.push(c.r,c.g,c.b)}
    }
    for(let i=1;i<rings.length;i++)for(let k=0;k<4;k++)quad(rings[i-1][k],rings[i][k],rings[i][(k+1)%4],rings[i-1][(k+1)%4])
  }
  mesh(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.92}))
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}

export const scene:Scene={name:'dnipro-merefa-bridge',points:line,margin:12,
  solids:landPiers.map(([x,z,u,v],i)=>solidBox(`dnipro-merefa-bridge/${i}`,[x,z],1.9,i>1&&i<7?3.6:2*half,u,v)),
  *draw(w,s,out){
  const edges=track(w)
  if(!edges.length)return
  const all=piers(w,edges),nose=new T.CylinderGeometry(.5,.5,1,14),box=new T.BoxGeometry()
  const first=all[0].s-14
  for(let k=0;k<all.length;k++){
    const p=all[k],q=all[k+1],clear=p.deck-p.bed,yaw=-Math.atan2(p.v,p.u),wet=p.bed<water+.2,wide=narrow(p.s)
    const spring=wet?water+Math.min(1.7,clear*.22):p.bed+.5,low=wet?water-3:p.bed-1.2
    s.at(p.x,0,p.z,yaw)
    // Round-ended pier, then the pair of tall posts that carries the deck.
    s.put(0,(low+spring)/2,0,2.3,spring-low,wet?2*wide-.9:2*wide,ochre)
    for(const t of [-1,1]){
      if(wet)s.put(0,(low+spring)/2,t*(wide-.45),2.3,spring-low,2.3,ochre,nose)
      for(const d of [-.72,.72])s.put(d,(spring+p.deck-.9)/2,t*(wide-.32),.42,p.deck-.9-spring,.62,pale)
    }
    s.put(0,spring+.1,0,2.4,.2,2*wide+.1,pale)
    s.put(0,p.deck-1.05,0,2.3,.4,2*half+.25,pale)
    if(k%3===1){
      // Lattice catenary portal.
      for(const t of [-1,1]){
        const o=t*(half-.05),y=p.deck-.1
        for(const d of [-.28,.28])s.bar(d,y,o,d,y+6.6,o,.09,steel,box)
        for(let i=0;i<8;i++)s.bar(i%2?.28:-.28,y+i*.82,o,i%2?-.28:.28,y+(i+1)*.82,o,.05,steel,box)
      }
      for(const h of [5.75,6.45])s.bar(0,p.deck+h,-half,0,p.deck+h,half,.1,steel,box)
      for(let i=0;i<6;i++)s.bar(0,p.deck+(i%2?5.75:6.45),-half+i*half/3,0,p.deck+(i%2?6.45:5.75),-half+(i+1)*half/3,.05,steel,box)
    }
    if(!q||q.s-p.s>30||q.s-p.s<9)continue
    // Two ribs per span with open spandrels and a thin post at each haunch.
    const sweep=new Sweep(w,edges),from=p.s+.7,to=q.s-.7,mid=(from+to)/2,reach=(to-from)/2
    const end=q.bed<water+.2?water+Math.min(1.7,(q.deck-q.bed)*.22):q.bed+.5
    const axis=(d:number,deck:number)=>{
      const x=Math.max(-1,Math.min(1,(d-mid)/reach)),foot=(spring+end)/2+(end-spring)/2*x-.35,top=deck-1.05
      return {y:foot+(top-foot)*(1-Math.abs(x)**2.25),x:Math.abs(x)}
    }
    if(Math.min(clear,q.deck-q.bed)>3.4){
      const cuts=sweep.stations(from,to,1.35)
      for(const t of [-1,1]){
        const edge=Math.min(wide,narrow(q.s)),a=t*(edge-.05),b=t*(edge-.85)
        sweep.run(cuts,(d,deck)=>{const {y,x}=axis(d,deck);return [y-.3-.5*x*x,y+.3+.35*x*x]},Math.min(a,b),Math.max(a,b),ochre)
        for(const d of [-.64,.64]){
          const at=sweep.at(mid+d*reach),y=axis(mid+d*reach,at.deck).y
          if(at.deck-.9-y<1)continue
          s.at(at.x,0,at.z,-Math.atan2(at.v,at.u))
          s.put(0,(y+at.deck-.9)/2,t*(edge-.45),.36,at.deck-.9-y,.5,pale)
        }
      }
      out.add(sweep.mesh())
    }
    if(k%8===7)yield
  }
  // Footways either side of the engine's track slab, with a light railing.
  const last=edges.at(-1)!,total=last.start+last.len
  const open=(a:number)=>{const p=new Sweep(w,edges).at(a);return p.deck-w.height(p.x,p.z)>1.2}
  const deck=new Sweep(w,edges),cuts=deck.stations(Math.max(0,first),total,6)
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i]
    if(!open(a)||!open(b))continue
    for(const t of [-1,1]){
      const run=(o0:number,o1:number,y0:number,y1:number,c:number)=>deck.run([a,b],(_,d)=>[d+y0,d+y1],Math.min(t*o0,t*o1),Math.max(t*o0,t*o1),c)
      run(1.5,half+.25,-.86,-.06,ochre)
      run(half-.02,half+.3,-.3,.14,pale)
      run(half+.1,half+.17,.98,1.05,rust)
      run(half+.11,half+.16,.55,.6,rust)
      const n=Math.max(1,Math.round((b-a)/2))
      for(let k=0;k<n;k++){
        const p=deck.at(a+(b-a)*k/n)
        s.at(p.x,0,p.z,-Math.atan2(p.v,p.u))
        s.put(0,p.deck+.55,t*(half+.135),.07,.9,.07,rust)
      }
    }
  }
  out.add(deck.mesh())
}}

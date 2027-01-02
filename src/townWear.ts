import {distance,key,isRail,nearest,inArea,random,size,type Cell,type World} from './geography.ts'
import {walls} from './storefronts.ts'
import {plot} from './townFrontage.ts'
import {wornPatch} from './troddenYards.ts'
import {decodeCrowns} from './treeSurvey.ts'
import type {Building,Point} from './types.ts'

export interface Trail {p:Point[];width:number;paved:boolean;patches:[x:number,z:number,along:number,across:number,angle:number][]}
/** Longest shortcut from a block to a mapped way, metres. */
const shortcut=64,halo=shortcut+12
const kept=new Set(['water','parking','pitch','flowerbed','playground','forest','wood','sand'])

function trunks(w:World,x:number,z:number){
  const i=Math.floor(x/size),j=Math.floor(z/size),crowns=w.cells.get(key(i,j))?.crowns
  return crowns?decodeCrowns(i,j,crowns):[]
}

function open(w:World,a:Point,b:Point,paved:boolean){
  const n=Math.ceil(distance(a,b)/1.5)
  for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,c=w.near(x,z)
    if(w.wall(x,z,.9)||w.wet(x,z)||c.areas.some(s=>kept.has(s.type)&&inArea(x,z,s)))return false
    if(c.covers.some(s=>(s.kind==='pitch'||s.kind==='playground')&&inArea(x,z,{type:s.kind,p:s.p})))return false
    if(c.edges.some(e=>isRail(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<3))return false
    if(paved)for(const u of [-2,2])for(const [tx,tz] of trunks(w,x+u,z+u))if(Math.hypot(tx-x,tz-z)<1.7)return false
  }
  return true
}

function wayFrom(w:World,p:Point){
  let best:Point|undefined,reach=shortcut
  const seen=new Set<Cell>()
  for(const u of [-1,0,1])for(const v of [-1,0,1])seen.add(w.near(p[0]+u*shortcut,p[1]+v*shortcut))
  for(const c of seen)for(const e of c.edges){
    if(e.r.bridge||isRail(e.r))continue
    const q=nearest(...p,e.a,e.b),d=distance(p,q)
    if(d<reach){reach=d;best=q}
  }
  return best
}

const trails=new WeakMap<Building,Trail[]>()
function trailsOf(w:World,b:Building):Trail[]{
  const known=trails.get(b)
  if(known)return known
  const result:Trail[]=[]
  trails.set(b,result)
  if(plot(b)<240)return result
  const rnd=random(b.id)
  // Town facades carry doors on both long sides, so both need a walk. Where
  // trunks leave no room for paving, people still tread a trail between them.
  for(const {a,end,length} of walls(b).filter(s=>s.length>22).sort((p,q)=>q.length-p.length).slice(0,2)){
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,angle=Math.atan2(v,u)
    const side=w.wall(a[0]+u*length/2+v*.9,a[1]+v*length/2-u*.9,.1)?-1:1
    const at=(d:number,out:number):Point=>[a[0]+u*d+v*side*out,a[1]+v*d-u*side*out]
    const first=2.9+rnd()*1.2,offsets=[first,first+1.4,first+2.8,first+4.2]
    const clear=(paved:boolean)=>offsets.find(o=>open(w,at(-1.5,o),at(length+1.5,o),paved))
    const walk=clear(true),paved=walk!==undefined,off=walk??clear(false)
    if(off===undefined)continue
    const width=paved?1.9+rnd()*.5:.9+rnd()*.5,jitter=paved?0:.45
    const from=at(-1.5,off),to=at(length+1.5,off)
    const [start,stop]=[from,to].map(p=>{
      const way=wayFrom(w,p)
      return way&&open(w,p,way,paved)?way:undefined
    })
    if(!paved&&!start&&!stop)continue
    const p:Point[]=start?[start]:[],n=Math.ceil(length/7)
    for(let i=0;i<=n;i++)p.push(at(-1.5+(length+3)*i/n,off+(i&&i<n?(rnd()*2-1)*jitter:0)))
    if(stop)p.push(stop)
    const patches:Trail['patches']=[]
    for(let d=6+rnd()*8;d<length-4;d+=13+rnd()*16){
      const q=at(d,off+(paved?1.6:0)+rnd()*1.6)
      if(!w.wall(...q,1.4))patches.push([...q,2.2+rnd()*3.4,1.3+rnd()*1.3,angle])
    }
    result.push({p,width,paved,patches})
  }
  return result
}

/** Walks and trodden trails around the blocks of a town: estimated from their
 * outlines and the nearest way, because the map has neither doors nor footpaths there. */
export function townTrails(w:World,c:Cell):Trail[]{
  if(!w.city.town)return []
  const x0=c.i*size-halo,z0=c.j*size-halo,x1=x0+size+halo*2,z1=z0+size+halo*2,seen=new Set<Building>()
  const result:Trail[]=[]
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++)for(const b of w.cells.get(key(i,j))?.walls??[]){
    if(seen.has(b))continue
    seen.add(b)
    if(b.p.some(([x,z])=>x>x0&&x<x1&&z>z0&&z<z1))result.push(...trailsOf(w,b))
  }
  return result
}

function trace(g:CanvasRenderingContext2D,p:Point[]){
  g.beginPath();g.moveTo(...p[0])
  for(let i=1;i<p.length-1;i++)g.lineTo(...p[i])
  g.lineTo(...p[p.length-1])
}

/** Hard ground that low plants must leave free. */
export function onTownWalk(walks:Trail[],x:number,z:number){
  return walks.some(({p,width})=>p.some((b,i)=>i>0&&distance([x,z],nearest(x,z,p[i-1],b))<width/2+.3))
}

export function paintTownWalks(g:CanvasRenderingContext2D,w:World,c:Cell){
  const walks=townTrails(w,c).filter(t=>t.paved)
  g.save();g.lineCap=g.lineJoin='round'
  for(const [wider,stroke] of [[.7,'#3a000060'],[.12,'#00a016'],[0,'#00d01b']] as const)for(const {p,width} of walks){
    trace(g,p);g.lineWidth=width+wider;g.strokeStyle=stroke;g.stroke()
  }
  g.restore()
}

export function paintTownWear(g:CanvasRenderingContext2D,w:World,c:Cell){
  if(!w.city.town)return
  const x0=c.i*size,z0=c.j*size,beside=(x:number,z:number,r:number)=>x>x0-r&&x<x0+size+r&&z>z0-r&&z<z0+size+r
  g.save();g.lineCap=g.lineJoin='round'
  for(const {p,width,paved,patches} of townTrails(w,c)){
    for(const q of patches)if(beside(q[0],q[1],6))wornPatch(g,...q)
    if(paved)continue
    trace(g,p)
    for(const [scale,alpha] of [[2.4,.42],[1.5,.7],[1,.95]]){
      g.lineWidth=width*scale;g.strokeStyle='rgba(8,0,0,'+alpha+')';g.stroke()
    }
  }
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    const crowns=w.cells.get(key(i,j))?.crowns
    if(crowns)for(const [x,z,h,d] of decodeCrowns(i,j,crowns))if(h>6&&beside(x,z,3)){
      const r=Math.min(2.6,.9+d*.2)
      wornPatch(g,x,z,r,r*.8,x+z)
    }
  }
  g.restore()
}

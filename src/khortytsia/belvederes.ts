import * as T from 'three'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import {random} from '../geography.ts'
import {granite} from '../outcrops.ts'
import {Batch} from '../streetBatch.ts'
import {stampTree} from '../streetTree.ts'
import {Species} from '../treeSurvey.ts'
import type {IslandSite} from './site.ts'
import {beam,loversStairs} from './belvederesStairs.ts'
import {cossackMamay,flagstones,oldLighthouse} from './belvederesMamay.ts'
import {cliff,cliffColumns,cliffLevels,cliffRailing,cliffWalls,lighthouse,mamay,oak,place,pysanka,ring,ringLevel,
  steppe,steppeCorner,steppeLevel} from './plans/belvederes.ts'
import {at,legs} from './plans/belvederesStairs.ts'

const white=0xf1f0ea,teal=0x4fa79b
const round=new T.CylinderGeometry(.5,.5,1,16)
const slim=new T.CylinderGeometry(.5,.5,1,8)
const chunk=new T.DodecahedronGeometry(.5)
const turn=(x:number,y:number,z:number)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))

/** Flat band along the horseshoe of the cliff belvedere, thickness 1. */
function horseshoe(outer:number,inner:number,back:number){
  const shape=new T.Shape()
  // absarc does not join a bare moveTo.
  shape.moveTo(outer,back)
  shape.lineTo(outer,0)
  shape.absarc(0,0,outer,0,Math.PI,false)
  shape.lineTo(-outer,back)
  if(inner){
    shape.lineTo(-inner,back)
    shape.absarc(0,0,inner,Math.PI,0,true)
    shape.lineTo(inner,back)
  }
  // Lie flat: the arc side of the drawing becomes local +z.
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:20}).rotateX(Math.PI/2)
}

function rubble(s:Site,seed:number,n:number,where:(t:number,r:number)=>readonly [number,number,number],size:number){
  const rnd=random(seed)
  for(let i=0;i<n;i++){
    const [x,y,z]=where((i+rnd()*.8)/n,rnd()),k=size*(.7+rnd()*.7),shade=.78+rnd()*.45
    s.put(x,y,z,k*1.25,k*.8,k,0xffffff,chunk,granite,0,turn(rnd()*.7,rnd()*6,rnd()*.7))
    s.bins.get(granite)!.get(chunk)!.at(-1)![1].setRGB(shade*1.08,shade,shade*.9)
  }
}

function cliffBelvedere(w:World,s:Site){
  const {floor,terrace}=cliffLevels(w.height),{r,back,outer,stairHalf,stair:[top,bottom],steps}=cliff
  s.at(cliff.p[0],floor,cliff.p[1],cliff.yaw)
  const spot=place(cliff.p,cliff.yaw)
  s.put(0,0,0,1,.16,1,0xcac5ba,horseshoe(outer,0,bottom))
  s.put(0,-.14,0,1,3.4,1,0xb9aa98,horseshoe(outer-.12,0,bottom),granite)
  // Courses of undressed stone on the drum, laid as in the photographs.
  const length=Math.PI*(outer-.1)+2*-bottom
  rubble(s,1935,230,(t,h)=>{
    const q=(t*6%1)*length,y=-.32-Math.floor(t*6)*.42-h*.16
    if(q<-bottom)return [outer-.12,y,bottom+q]
    if(q>length+bottom)return [-(outer-.12),y,bottom+length-q]
    const a=(q+bottom)/(outer-.1)
    return [(outer-.12)*Math.cos(a),y,(outer-.12)*Math.sin(a)]
  },.5)
  // Boulders of the cliff below. The relief there has a slope instead.
  rubble(s,40,26,(t,h)=>{
    const a=Math.PI*(1.12*t-.06),d=outer+1.5+h*4.6,p=spot(d*Math.cos(a),d*Math.sin(a))
    return [d*Math.cos(a),w.height(...p)-floor-.05,d*Math.sin(a)]
  },1.8)
  for(const [x,z] of cliffColumns){
    s.put(x,1.42,z,.3,2.85,.3,white,round)
    s.put(x,2.8,z,.44,.12,.44,white)
  }
  s.put(0,3.16,0,1,.34,1,white,horseshoe(r+.26,r-.26,back-.3))
  s.put(0,3.22,0,1,.07,1,0x8d7564,horseshoe(r+.72,r-.42,back-.45))
  s.put(0,3.42,0,1,.2,1,white,horseshoe(r+.5,r-.3,back-.4))
  for(const d of [-1,1]){
    s.put(d*r,3.1,back-.02,.8,.62,.72,white)
    s.put(d*r,3.47,back-.02,.62,.18,.56,white)
  }
  for(const [a,b] of cliffRailing){
    const flat=(y:number,h:number,width:number,tint:number)=>{
      const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      s.put(mid[0],y,mid[1],width,h,len,tint,undefined,undefined,Math.atan2(b[0]-a[0],b[1]-a[1]))
      return len
    }
    const len=flat(.84,.08,.12,teal);flat(.14,.07,.1,teal)
    const n=Math.round(len/.24)
    for(let i=1;i<n;i++)s.put(a[0]+(b[0]-a[0])*i/n,.49,a[1]+(b[1]-a[1])*i/n,.07,.64,.07,white)
  }
  const tread=(bottom-top)/steps,rise=(terrace-floor)/steps
  for(let i=0;i<steps;i++){
    const y=terrace-floor-(i+1)*rise
    s.put(0,y/2-.7,top+(i+.5)*tread,stairHalf*2,y+1.4,tread,0xb8b2a6)
  }
  for(const d of [-1,1]){
    s.put(d*(stairHalf+.14),(terrace-floor)/2+.3,(top+bottom)/2,.3,.95,bottom-top,white,undefined,undefined,0,
      turn(Math.atan2(terrace-floor,bottom-top),0,0))
    s.put(d*(stairHalf+.14),.3,bottom+.1,.46,1.5,.46,white)
  }
  const {near,far,half}=cliff.terrace
  s.put(0,terrace-floor-.75,(near+far)/2,half*2,1.5,far-near,0xb0a896)
  s.at(0,0,0)
  // Low lime-washed walls of rough stone with a rounded, cracked top.
  for(const [a,b] of cliffWalls){
    const p=spot(...a),q=spot(...b),y=terrace+.05
    beam(s,p,y+.12,q,y+.12,.46,1.1,0xdedacf)
    s.bar(p[0],y+.66,p[1],q[0],y+.66,q[1],.46,white,round)
  }
}

// Eight panels of ribbed sheet around a belt, as on the photographs.
function ribbed(radius:number){
  const points:number[]=[],index:number[]=[],n=8,ribs=11
  for(let i=0;i<n;i++){
    const corner=(k:number)=>[radius*Math.sin((k-.5)*Math.PI/4),radius*Math.cos((k-.5)*Math.PI/4)]
    const [a,b]=corner(i),[c,d]=corner(i+1),nx=(b-d)/-1,nz=(c-a)/-1,l=-Math.hypot(nx,nz)
    for(let k=0;k<=ribs*2;k++){
      const t=.02+.96*k/(ribs*2),out=k%2?.07:0,base=points.length/3
      const x=a+(c-a)*t+nx/l*out,z=b+(d-b)*t+nz/l*out
      points.push(x,-.5,z,x,.5,z)
      if(k)index.push(base-2,base,base-1,base-1,base,base+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(index)
  const flat=g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}
const sheet=new T.MeshStandardMaterial({roughness:.6,side:T.DoubleSide})

function riverBelvedere(w:World,s:Site){
  const y=ringLevel(w.height),{r}=ring,spot=place(ring.p,ring.yaw)
  s.at(ring.p[0],y,ring.p[1],ring.yaw)
  const disc=new T.CylinderGeometry(1,1,1,28)
  s.put(0,-.14,0,r,.28,r,0xd9d5ca,disc)
  s.put(0,-.5,0,1.75,.5,1.75,0xd6cfc0,disc)
  s.put(0,-1.5,0,1.55,1.6,1.55,0xa79a8a,disc)
  // Granite knoll under the plinth.
  rubble(s,52,44,(t,h)=>{
    const a=t*Math.PI*2,d=1.3+h*2.6
    const p=spot(d*Math.sin(a),d*Math.cos(a)),ground=w.height(...p)-y
    if(Math.cos(a)>.72)return [d*Math.sin(a),ground-.3,d*Math.cos(a)]
    return [d*Math.sin(a),Math.max(ground,-1.45-(d-1.3)*.7),d*Math.cos(a)]
  },1.9)
  const belt=ribbed(r+.12)
  s.put(0,.12,0,1,.46,1,white,belt,sheet)
  s.put(0,3.52,0,1,.5,1,white,ribbed(r+.18),sheet)
  s.put(0,3.42,0,r-.1,.16,r-.1,0xe6e3da,disc)
  const cap=new T.SphereGeometry(1,28,6,0,Math.PI*2,0,Math.PI/2)
  s.put(0,3.6,0,r-.05,.42,r-.05,0xdcd9d2,cap)
  for(let i=0;i<6;i++){
    const a=(i+.5)*Math.PI/3
    s.put(ring.columns*Math.sin(a),1.7,ring.columns*Math.cos(a),.17,3.4,.17,white,slim)
  }
  const edge=(i:number):Point=>[(r-.02)*Math.sin(i*Math.PI/8),(r-.02)*Math.cos(i*Math.PI/8)]
  for(let i=1;i<15;i++){
    const [a,b]=edge(i),[c,d]=edge(i+1)
    for(const h of [.62,.92])s.bar(a,h,b,c,h,d,.075,white,slim)
    if(i%2)s.bar(a,0,b,a,.94,b,.06,white,slim)
  }
  // Footbridge from the slope with green iron rails.
  const {bridge,bridgeHalf}=ring
  s.put(0,-.09,(r+bridge)/2-.1,bridgeHalf*2+.2,.18,bridge-r+.3,0xb5aea2)
  for(const d of [-1,1])for(let i=0;i<=4;i++){
    const z=r+(bridge-r)*i/4,x=d*(bridgeHalf+.05)
    s.bar(x,-.1,z,x,1,z,.05,0x3f6a58,slim)
    if(i<4)for(const h of [.35,.68,1])s.bar(x,h,z,x,h,z+(bridge-r)/4,h===1?.055:.03,0x3f6a58,slim)
  }
}

function wedge(outer:number,rise:number){
  const [a,b]=steppeCorner(0,outer),[c,d]=steppeCorner(1,outer)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([a,0,b,c,0,d,0,rise,0],3))
  g.computeVertexNormals()
  return g
}
function steppePavilion(w:World,s:Site){
  const y=steppeLevel(w.height),{r,sides}=steppe,step=2*Math.PI/sides
  let low=y
  for(let i=0;i<16;i++)low=Math.min(low,w.height(steppe.p[0]+r*Math.cos(i*Math.PI/8),steppe.p[1]+r*Math.sin(i*Math.PI/8)))
  const iron=0x26352f,pale=0xd8d3c2
  s.at(steppe.p[0],y,steppe.p[1],steppe.yaw)
  const base=new T.CylinderGeometry(r+.12,r+.12,1,sides,1,false,step/2)
  s.put(0,(low-y-.4)/2,0,1,y-low+.4,1,0x9d958a,base)
  const deck=new T.CircleGeometry(r+.1,sides,Math.PI/8).rotateX(-Math.PI/2),uv=deck.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4.5,uv.getY(i)*4.5)
  s.put(0,.012,0,1,1,1,0xd9d9d9,deck,flagstones())
  const roof=wedge(r+.75,1.55),lining=wedge(r+.6,1.45),bands=[0x9d3a3c,0xc08a35,0x2d5c86,0x9d3a3c,0x4d7a4a,0xc08a35,0x2d5c86,0x4d7a4a]
  const width=2*r*Math.sin(step/2),deep=r*Math.cos(step/2)
  for(let i=0;i<sides;i++){
    s.at(steppe.p[0],y,steppe.p[1],steppe.yaw+i*step)
    s.put(0,2.55,0,1,1,1,0xdccfc9,roof,sheet)
    s.put(0,2.5,0,1,1,1,bands[i],lining,sheet)
    const [a,b]=steppeCorner(1),[c,d]=steppeCorner(1,r+.78)
    s.bar(a,0,b,a,2.74,b,.13,iron,slim)
    s.bar(c,2.56,d,0,4.13,0,.09,iron,slim)
    s.put(0,2.42,(r+.68)*Math.cos(step/2),2*(r+.75)*Math.sin(step/2),.12,.05,0x6b5a35)
    s.put(0,2.6,deep,width,.1,.1,iron)
    // Side 0 is the doorway. Its opposite keeps the bench but has no lattice.
    if(i===0)continue
    s.put(0,.44,deep,width-.1,.88,.09,pale)
    s.put(0,.6,deep-.06,width-.3,.56,.04,i%2?0x8a3034:0x2b4f73)
    s.put(0,.45,deep-.33,width-.55,.05,.4,i%2?0x7b2d30:0x29486a)
    for(const e of [-1,1])s.put(e*(width/2-.55),.22,deep-.33,.06,.44,.34,iron)
    if(i===sides/2)continue
    const bars=11
    for(let k=1;k<bars;k++){
      const u=k/bars*2-1,h=1.78+.62*Math.sqrt(1-u*u)
      s.put(u*width/2,(.88+h)/2,deep,.022,h-.88,.022,iron)
      if(k>1){
        const v=(k-1)/bars*2-1
        s.bar(v*width/2,1.78+.62*Math.sqrt(1-v*v),deep,u*width/2,h,deep,.035,iron,slim)
      }
    }
    s.put(0,1.78,deep,width-.1,.025,.025,iron)
  }
}

// A painted band of leaves and berries under the coping, not a copied pattern.
function ornament(){
  const c=document.createElement('canvas');c.width=512;c.height=96
  const g=c.getContext('2d')!
  g.fillStyle='#f3f2ec';g.fillRect(0,0,512,96)
  for(let i=0;i<10;i++){
    const x=i*51.2+25.6,y=i%2?56:42
    for(let k=0;k<6;k++){
      g.save();g.translate(x,y);g.rotate(k*Math.PI/3)
      g.fillStyle=i%2?'#2f3a33':'#9c2329'
      g.beginPath();g.ellipse(0,13,6,11,0,0,7);g.fill();g.restore()
    }
    g.fillStyle='#c9a13f';g.beginPath();g.arc(x,y,4.5,0,7);g.fill()
  }
  g.strokeStyle='#4b5549';g.lineWidth=4
  g.beginPath();for(let x=0;x<=512;x+=8)g.lineTo(x,49-24*Math.cos(x*Math.PI/51.2));g.stroke()
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.repeat.set(2,1);map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.92})
}
function pysankaWall(w:World,s:Site){
  const {a,b,posts}=pysanka,face=new T.PlaneGeometry(),paint=ornament()
  const n=posts-1,spot=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])-Math.PI/2,len=Math.hypot(b[0]-a[0],b[1]-a[1])/n
  for(let i=0;i<=n;i++){
    const p=spot(i/n),y=w.height(...p)
    s.at(p[0],y,p[1],yaw)
    s.put(0,.36,0,.36,1.12,.36,white)
    s.put(0,.93,0,.4,.36,.4,white,round,undefined,0,turn(Math.PI/2,0,0))
    if(i===n)continue
    const q=spot((i+.5)/n),h=w.height(...q)
    s.at(q[0],h,q[1],yaw)
    s.put(0,.28,0,len,1,.24,white)
    s.put(0,.8,0,len,.06,.32,0xe2e0d8)
    for(const d of [0,Math.PI])s.put(0,.5,d?-.125:.125,len-.36,.5,1,0xffffff,face,paint,d)
  }
}

function oldOak(w:World,out:T.Group){
  const {p:[x,z],h,width}=oak,batch=new Batch(w.height)
  stampTree(batch,w,[],0,{x,y:w.height(x,z),z,h,a:oak.lean,clearance:3.1,column:0,diameter:width,scenery:false,
    species:Species.oak,tint:new T.Color(.72,.72,.6),width,spread:.95})
  out.add(batch.finish(true))
}

const around=([x,z]:Point,r:number):Point[]=>[[x-r,z-r],[x+r,z+r]]
export const sites:IslandSite[]=[
  {name:'belvedere-cliff',points:around(cliff.p,9),margin:12,draw:cliffBelvedere},
  {name:'belvedere-river',points:around(ring.p,5),margin:12,draw:riverBelvedere},
  {name:'belvedere-steppe',points:around(steppe.p,5),margin:12,draw:steppePavilion},
  {name:'lovers-stairs',points:legs.flatMap(leg=>[at(leg,0),at(leg,leg.feet.at(-1)!)]),margin:8,draw:loversStairs},
  {name:'cossack-mamay',points:around(mamay.p,6),margin:12,draw:cossackMamay},
  {name:'old-lighthouse',points:around(lighthouse.p,2),margin:12,draw:oldLighthouse},
  {name:'pysanka-wall',points:[pysanka.a,pysanka.b],margin:8,draw:pysankaWall},
  {name:'hundred-year-oak',points:around(oak.p,8),margin:12,draw:(w,_,out)=>oldOak(w,out)},
]

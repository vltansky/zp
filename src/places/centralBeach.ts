import {Face,type Batches,type Vertex} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {Craft,outward,vines} from './shore/craft.ts'

// The cafes of the central beach as the panoramas of August 2016 show them.
// Outlines are mapped, heights and hidden sides are estimated.
// See docs/places/central-beach.md.
type Draw=(k:Kit)=>void
class Kit{
  readonly c:Craft
  readonly p:Point[]
  /** Lowest ground under the outline, less a margin, and the highest. */
  readonly low:number
  y:number
  constructor(readonly b:Batches,building:Building,readonly elevation:Elevation,readonly lod:number){
    this.c=new Craft(b);this.p=building.p
    const h=this.p.map(q=>elevation(...q))
    this.low=Math.min(...h)-.4;this.y=Math.max(...h)
  }
  faces(ring=this.p){return ring.map((q,i)=>outward(q,ring[(i+1)%ring.length],ring,this.b))}
  /** The side that looks most nearly along (u,v). */
  front(u:number,v:number,ring=this.p){
    const score=(f:Face)=>(-f.v*u+f.u*v)*Math.min(f.length,12)
    return this.faces(ring).reduce((a,f)=>score(f)>score(a)?f:a)
  }
  walls(h:number,col:number,ring=this.p){
    const fs=this.faces(ring)
    for(const f of fs)f.panel(f.length/2,this.low,f.length,this.y+h-this.low,0,col,this.b.stucco)
    return fs
  }
  windows(f:Face,h:number,frame:number,step=2.6,sill=.8){
    const n=Math.floor(f.length/step)
    for(let i=0;i<n;i++){
      const x=f.length*(i+.5)/n,w=Math.min(1.7,f.length/n-.5)
      f.box(x,this.y+sill-.08,w+.18,h+.16,.04,.05,frame);f.pane(x,this.y+sill,w,h,.06,2+(i*3+n)%6,0x9aa9ab)
    }
  }
  /** Hipped roof over four corners. The ridge runs along the longer side. */
  hip(ring:Point[],h:number,rise:number,col:number,over=.45,edge=0x7c241d){
    const cloth=edge!==0x7c241d
    const long=(i:number)=>Math.hypot(ring[(i+1)%4][0]-ring[i][0],ring[(i+1)%4][1]-ring[i][1])
    const [a,b,c,d]=long(0)+long(2)>=long(1)+long(3)?ring:[...ring.slice(1),ring[0]]
    const mid=(p:Point,q:Point,t=.5):Point=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],m=mid(mid(a,b),mid(c,d))
    const eave=(p:Point):Vertex=>{
      const l=Math.hypot(p[0]-m[0],p[1]-m[1]),k=(l+over*1.4)/l
      return [m[0]+(p[0]-m[0])*k,this.y+h,m[1]+(p[1]-m[1])*k]
    }
    const ends=[mid(a,d),mid(b,c)],short=(long(1)+long(3))/4,len=Math.hypot(ends[1][0]-ends[0][0],ends[1][1]-ends[0][1])
    const t=Math.min(.45,short/len),[r,s]=[mid(ends[0],ends[1],t),mid(ends[0],ends[1],1-t)].map(([x,z]):Vertex=>[x,this.y+h+rise,z])
    const [A,B,C,D]=[a,b,c,d].map(eave),inner:Vertex=[m[0],this.y-9,m[1]]
    const slopes=[[A,B,s,r],[C,D,r,s],[B,C,s,s],[D,A,r,r]] as const
    for(const q of slopes)this.c.quad(...q,col,inner)
    this.c.quad(A,B,C,D,0x5d5046,[m[0],this.y+99,m[1]],.7)
    if(this.lod<2)for(const [i,q] of [A,B,C,D].entries()){
      this.c.beam(q,[B,C,D,A][i],.1,.2,cloth?edge:0x5b3026)
      this.c.beam(q,i===1||i===2?s:r,.16,.1,edge)
    }
    // Standing ribs of the metal tiles.
    if(!this.lod&&!cloth)for(const [p,q,u,v] of slopes.slice(0,2))for(let i=1;i<14;i++){
      const k=i/14,at=(a:Vertex,b:Vertex):Vertex=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+.03,a[2]+(b[2]-a[2])*k]
      this.c.beam(at(p,q),at(v,u),.05,.04,0x86261f)
    }
  }
  /** White party tent with a pointed gable over four corners. */
  marquee(ring:Point[],h:number,rise:number,panes:boolean){
    this.hip(ring,h,rise,0xf1efe8,.15,0xdedbd2)
    for(const f of this.faces(ring)){
      const n=Math.max(1,Math.round(f.length/3)),step=f.length/n
      f.panel(f.length/2,this.low,f.length,this.y+h-this.low,0,panes?0xe9e6dd:0xe2ddd0)
      f.box(f.length/2,this.y+h-.35,f.length+.1,.35,.08,.08,0xf6f4ee)
      if(this.lod===2)continue
      for(let i=0;i<=n;i++)f.box(step*i,this.y-.1,.14,h,.1,.12,0xc9c6bd)
      for(let i=0;i<n;i++){
        // Clear plastic between the gathered curtains.
        if(panes)f.box(step*(i+.5),this.y+.25,step*.66,h-.75,.03,.03,0x8f9c9c)
        for(const s of [-1,1])for(let j=0;j<4;j++)f.poly([step*(i+.5+s*(.46-j*.05)),this.y,.05+.07*(j%2)],[step*(i+.5+s*(.41-j*.05)),this.y,.12-.07*(j%2)],
          [step*(i+.5+s*(.41-j*.075)),this.y+h-.35,.12-.07*(j%2)],[step*(i+.5+s*(.46-j*.075)),this.y+h-.35,.05+.07*(j%2)],j%2?0xe2dfd5:0xf4f1e8)
      }
    }
  }
}
const red=0x9b3227

// «У Берёзки»: lemon and blue paint, a red roof and a veranda under ivy.
const birch:Draw=k=>{
  const fs=k.walls(2.75,0xdfd18a),f=k.front(.8,-.6),L=f.length
  k.hip(k.p,2.75,1.7,red)
  for(const e of fs){
    e.box(e.length/2,k.y-.3,e.length+.04,1,.05,.06,0x3f76ad)
    if(k.lod<2)k.windows(e,1.15,0xf0ede2)
  }
  // The veranda is painted onto the street side as a shallow porch.
  f.box(L/2,k.y+2.35,L,.18,1.5,1.5,0x6b4a33)
  for(let x=.3;x<L;x+=2.35)f.box(x,k.y-.4,.16,2.8,1.45,.16,0x6b4a33)
  for(let x=1.5;x<L-1;x+=2.35){
    if(Math.abs(x-L/2)<1.3)continue
    f.box(x,k.y-.5,1.9,1.05,1.5,.42,0x8f4b38)
    vines(f,x,k.y+.62,1.7,.5,1.42,k.lod?5:12,.36)
  }
  if(k.lod<2){
    for(let x=1.4;x<L;x+=2.35)vines(f,x,k.y+1.75,2.3,1,1.56,k.lod?8:20,.42)
    f.box(L/2,k.y+2.55,6.4,1.3,1.66,.08,0xc92f25,true)
    f.text('ШАШЛЫКИ - ШАУРМА',L/2,k.y+2.66,.46,1.69,0xfff3d0,true)
    f.text('У БЕРЁЗКИ',L/2,k.y+3.24,.52,1.69,0xf6e27a,true)
    const [x,z]:Point=[f.x+f.u*L*.8-f.v*3.6,f.z+f.v*L*.8+f.u*3.6]
    k.c.parasol(x,k.elevation(x,z),z,1.35,0x2b62b0,.5)
  }
  const [a,,m]=k.p,x=(a[0]+m[0])/2,z=(a[1]+m[1])/2
  k.c.beam([x+1,k.y+2.8,z],[x+1,k.y+5.2,z],.7,.7,0x8f4b38)
}

// White walls with dark half-timbering under the same red roof.
const timbered:Draw=k=>{
  const fs=k.walls(2.7,0xe9e5da)
  k.hip(k.p,2.7,1.6,red)
  for(const f of fs){
    k.windows(f,1.1,0x4a3226,2.8)
    if(k.lod===2)continue
    for(const y of [-.1,.62,2.5])f.box(f.length/2,k.y+y,f.length+.06,.14,.06,.06,0x4a3226)
    for(let i=0,n=Math.max(1,Math.round(f.length/2.8));i<=n;i++)f.box(f.length*i/n,k.y-.3,.15,3,.07,.08,0x4a3226)
  }
}
const pavilion:Draw=k=>{
  const fs=k.walls(2.6,0xcdb795)
  k.hip(k.p,2.6,1.25,0x9d4a35)
  for(const f of fs){
    k.windows(f,1.25,0x6a4630,2.4,.7)
    if(k.lod<2)f.box(f.length/2,k.y+2.25,f.length+.3,.12,.75,.75,0x9b3f33)
  }
}
const kiosk:Draw=k=>{
  const fs=k.walls(2.7,0xe9e9e4),c=k.p.map(([x,z]):Vertex=>[x,k.y+2.72,z])
  k.c.quad(c[0],c[1],c[2],c[3],0xbfc0bb,[c[0][0],0,c[0][2]])
  for(const f of fs){
    f.box(f.length/2,k.y+2.4,f.length+.3,.34,.15,.15,0x4d86b8)
    if(f.length>5)k.windows(f,1.1,0x9aa0a2,2.2,.95)
  }
}

// «MALIBU»: a big white tent with curtains, a tan portal towards the road.
const malibu:Draw=k=>{
  const [,,a,b,c,d,e,f]=k.p
  k.marquee([a,b,e,f],3.3,2.5,true)
  // The low link to the neighbouring tent.
  k.marquee([k.p[0],k.p[1],a,f],2.9,.8,true)
  const ring=[b,c,d,e],h=4.5
  for(const g of k.walls(h,0xc9ab7e,ring)){
    g.box(g.length/2,k.y+h,g.length+.3,.22,.15,.3,0x9c7d55)
    if(k.lod<2)g.box(g.length/2,k.y-.3,g.length+.1,.7,.06,.08,0x8d7352)
  }
  const top=ring.map(([x,z]):Vertex=>[x,k.y+h+.05,z])
  k.c.quad(top[0],top[1],top[2],top[3],0x8e8577,[top[0][0],0,top[0][2]])
  const g=k.front(.6,-.8,ring),L=g.length
  g.box(L/2,k.y,3.2,3,.05,.08,0x6f5638);g.pane(L/2,k.y+.05,2.8,2.75,.07,4,0x7f8c90)
  g.text('MALIBU',L/2,k.y+3.35,.95,.08,0xfff6e2,true)
  if(k.lod===2)return
  for(const s of [-1,1])g.box(L/2+s*2.3,k.y,.5,3.2,.35,.35,0xb8966a)
}
// Its summer terrace: planters, a deck and square white parasols.
const umbrellas:Draw=k=>{
  const y=k.y+.12,q=k.p,deck=[q[1],q[6],q[7],q[8],q[0]]
  for(const f of k.faces()){
    f.panel(f.length/2,k.low,f.length,y-k.low,0,0x9b8c78,k.b.stucco)
    f.box(f.length/2,y,f.length-.2,.55,-.05,.4,0x7a5a3d)
    if(k.lod<2)vines(f,f.length/2,y+.6,f.length-.4,.25,-.25,Math.round(f.length*(k.lod?1.5:4)),.3)
  }
  const middle=[(q[1][0]+q[8][0])/2,(q[1][1]+q[8][1])/2]
  for(const ring of [[deck[0],deck[1],deck[2],deck[2]],[deck[0],deck[2],deck[3],deck[4]],[q[2],q[3],q[4],q[5]],[q[1],q[2],q[5],q[6]]]){
    const [a,b,c,d]=ring.map(([x,z]):Vertex=>[x,y,z])
    k.c.quad(a,b,c,d,0x8d6e50,[middle[0],-99,middle[1]],1,true)
  }
  for(const [i,[x,z]] of [[-791.5,1361],[-786.2,1354.6],[-786.8,1364.6],[-781.2,1358.6],[-777.2,1363],[-776.8,1356.8]].entries()){
    k.c.parasol(x,y,z,1.75,0xf2efe6,.6)
    if(k.lod<2){k.c.table(x+.95,y,z,.6+i,0x9a7a58,1.2)}
  }
}

// Santa Fe: flat tan stucco with stepped parapets, after the adobe houses.
const santaFe:Draw=k=>{
  const h=3.5
  k.y-=.6 // the ground drops towards the river
  for(const [i,f] of k.walls(h,0xc79a68).entries()){
    const L=f.length
    f.box(L/2,k.y+h,L+.2,.5+(i%3===0?.5:0),.1,.4,0xbd8e5c,true)
    if(k.lod===2)continue
    f.box(L/2,k.y-.4,L+.06,.9,.06,.06,0x9a6d48)
    if(L<4)continue
    k.windows(f,1.35,0x5b3b28,3.2,.85)
    // Beam ends under the parapet.
    for(let x=.8;x<L-.4;x+=1.4)f.box(x,k.y+h-.45,.2,.2,.42,.42,0x5b3b28)
  }
}
const pergola:Draw=k=>{
  const y=k.y+.15,h=2.75,at=([x,z]:Point,up:number):Vertex=>[x,y+up,z],[a,b,c,d]=k.p
  for(const f of k.faces()){
    f.panel(f.length/2,k.low,f.length,y-k.low,0,0x8f8371,k.b.stucco)
    for(let i=0,n=Math.round(f.length/3.4);i<=n;i++)f.box(f.length*i/n,y,.16,h,-.02,.16,0x5a3f2c)
    f.box(f.length/2,y+h,f.length+.4,.2,.1,.16,0x5a3f2c)
    if(k.lod<2){f.box(f.length/2,y+.92,f.length,.09,-.02,.09,0x6b4c35);f.box(f.length/2,y+.45,f.length,.07,-.02,.07,0x6b4c35)}
  }
  k.c.quad(at(a,0),at(b,0),at(c,0),at(d,0),0x8a6b4c,at(a,-9),1,true)
  const mix=(p:Point,q:Point,t:number):Point=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],n=k.lod?12:28
  for(let i=0;i<=n;i++)k.c.beam(at(mix(a,b,i/n),h+.26),at(mix(d,c,i/n),h+.26),k.lod?.6:.22,.09,0x6b4c35)
  if(k.lod<2)for(const s of [.22,.5,.78])for(const t of [.28,.72]){
    const [x,z]=mix(mix(a,b,t),mix(d,c,t),s);k.c.table(x,y,z,.62,0x8a6b4c)
  }
}
// «Бережок»: white tents behind a yellow arch.
const berezhok:Draw=k=>{
  const [a,b,c,d,e,f]=k.p,mid=(p:Point,q:Point):Point=>[(p[0]+q[0])/2,(p[1]+q[1])/2]
  k.marquee([a,b,c,mid(a,f)],2.6,1.7,false)
  k.marquee([c,d,e,f],2.6,1.9,false)
  const g=k.front(.75,-.66),L=g.length,n=k.lod?6:12
  for(let i=0;i<n;i++){
    const p=(j:number,r:number):Vertex=>[L/2+Math.cos(j/n*Math.PI)*r,k.y+1.5+Math.sin(j/n*Math.PI)*r*.95,1.2]
    g.poly(p(i,1.35),p(i,1.8),p(i+1,1.8),p(i+1,1.35),0xe3b52c);g.poly(p(i+1,1.35),p(i+1,1.8),p(i,1.8),p(i,1.35),0xe3b52c)
  }
  for(const s of [-1,1])g.box(L/2+s*1.575,k.y-.5,.45,2.05,1.25,.12,0xe3b52c,true)
  g.box(L/2,k.y+2.6,3.3,.55,1.3,.08,0x2f6f9f,true);g.text('БЕРЕЖОК',L/2,k.y+2.7,.4,1.33,0xffffff,true)
}

const looks:readonly (readonly [Draw,...number[]])[]=[[birch,1434634368],[timbered,1434634369,1434634371],
  [pavilion,1434634366,1434634367,1434634372],[kiosk,1434634370],[malibu,1434634357],[umbrellas,1434634358],
  [santaFe,785970110],[pergola,1434634364],[berezhok,1434634365]]
const hook=(draw:Draw):BuildingHooks=>({replace({b,building,elevation,lod}){draw(new Kit(b,building,elevation,lod));return true}})
export const place:Place={name:'central-beach',buildings:looks.flatMap(([draw,...ids])=>ids.map(id=>[id,hook(draw)] as const))}

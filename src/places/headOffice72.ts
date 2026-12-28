import {Face,type Batches} from '../masonry.ts'
import {hipRoof} from '../hipRoof.ts'
import type {Point} from '../types.ts'
import {canopy,headOffice72 as id,street,tower} from './entrances/headOffice72.ts'
import type {Place} from './place.ts'

// Brick office block at Pivdenne shose, 72: four storeys over a stone base,
// white cornices, a red hipped roof and a corner tower with a round belvedere.
// Heights are read off the 2011 street panoramas, the plan of the roof off the
// satellite picture. docs/places/head-office-72.md
const brick=0x9b5647,white=0xe6e1d6,stone=0xb3a690,frame=0xf0eee8,tile=0x9c4c40,
  dome=0x7d5d49,steel=0xdfe3e4,sheet=0xb9b6ac,dark=0x2c2f31
// Metres above the mean grade. `sill` is the lowest row, `storey` the next.
const H={base:2.2,sill:2.7,storey:4.1,row:1.85,band:14.3,wing:19.3,body:24.2}

function row(f:Face,y:number,xs:readonly number[],sill:number,h:number,seed:number,lod:number,d:number,w=1.45){
  for(const [i,x] of xs.entries()){
    f.roomWindow(x,y+sill,w,h,d+.03,(seed*5+i*3)%12,frame)
    if(lod<2)f.box(x,y+sill-.12,w+.2,.12,d+.12,.12,white)
  }
}
function cornice(f:Face,top:number,d:number,lod:number){
  const w=f.length
  f.box(w/2,top-.45,w+.9,.45,d+.5,.5,white)
  f.box(w/2,top-.8,w+.4,.35,d+.22,.22,white)
  if(!lod)for(let x=.4;x<w;x+=.85)f.box(x,top-.62,.3,.17,d+.42,.2,white)
}
function wall(f:Face,y:number,bottom:number,top:number,lod:number,seed:number,blind:boolean){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.base-bottom,.06,stone,b.stucco,2.4)
  f.panel(w/2,y+H.base,w,top-y-H.base,0,brick,b.brick,2.56)
  if(lod<2)f.box(w/2,y+H.band,w,.28,.08,.08,white)
  cornice(f,top,0,lod)
  if(blind)return
  const n=Math.max(1,Math.round(w/3.3)),xs=Array.from({length:n},(_,i)=>w*(i+.5)/n)
  for(let j=0;j<4;j++)row(f,y,xs,H.sill+j*H.storey,H.row,seed+j,lod,0)
  if(lod===2||w<9)return
  // Stone flanks every second window of the lowest row.
  for(let i=1;i<n;i+=2)f.panel(w*i/n,y+H.base,w/n-1.6,2.9,.02,stone,b.stucco,2.4)
  if(!lod)for(let x=w/n*2;x<w-1;x+=w/n*4)f.box(x,bottom,.13,top-.8-bottom,.16,.12,white)
}

// Fan-free arch: a half disc above a window or under the canopy.
function arch(f:Face,x:number,y:number,rx:number,ry:number,d:number,tint:number,parts=6){
  for(let i=0;i<parts;i++){
    const a=Math.PI*i/parts,e=Math.PI*(i+1)/parts
    f.poly([x,y,d],[x+rx*Math.cos(a),y+ry*Math.sin(a),d],[x+rx*Math.cos(e),y+ry*Math.sin(e),d],[x,y,d],tint)
  }
}

function belvedere(b:Batches,[cx,cz]:Point,y:number,lod:number){
  const n=lod===2?8:16,r=3.3
  // Walk so that every Face looks away from the axis.
  const at=(k:number,s:number):Point=>[cx+s*Math.cos(-k*2*Math.PI/n),cz+s*Math.sin(-k*2*Math.PI/n)]
  const profile=[[r+.35,4.2],[r*.8,5.3],[r*.45,6.3],[.12,6.9]] as const
  for(let k=0;k<n;k++){
    const f=new Face(at(k,r),at(k+1,r),b),w=f.length
    f.panel(w/2,y,w,3.7,0,brick,b.brick,2.56)
    f.panel(w/2,y+1.9,w,1.8,.01,white)
    f.pane(w/2,y+2,w*.62,1.4,.03,k%4,frame)
    f.box(w/2,y+3.7,w+.16,.5,.35,.4,white)
    for(let i=1;i<profile.length;i++){
      const [r0,h0]=profile[i-1],[r1,h1]=profile[i],buf=b.plain
      for(const [p,h] of [[at(k,r0),h0],[at(k+1,r0),h0],[at(k+1,r1),h1],[at(k,r1),h1]] as const)
        buf.vertex(p[0],y+h,p[1],dome,0,0,.9+.1*(k%2))
      buf.quad()
    }
  }
  for(let k=0;k<4;k++){
    const s=(q:number):Point=>[cx+.09*Math.cos(-q*Math.PI/2),cz+.09*Math.sin(-q*Math.PI/2)]
    const f=new Face(s(k),s(k+1),b)
    f.panel(f.length/2,y+6.8,f.length,3.9,0,steel)
  }
}

export const place:Place={name:'head-office-72',buildings:[[id,{facade:({b,building:{p},ring,y,bottom,lod,cap})=>{
  const left=p[street+1],right=p[street],top=y+H.wing
  if(hipRoof(b,ring,top,id,tile,lod,false)!==true)cap(b,ring,top,tile)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b)
    // The short east return of the street wing is bare brick on the panorama.
    wall(f,y,bottom,top,lod,i,a===right)
  }
  // Tower on the west end of the street wing, slightly proud of it.
  const front=new Face(left,right,b)
  const at=(x:number,d:number):Point=>[front.x+x*front.u-d*front.v,front.z+x*front.v+d*front.u]
  const {from,to,proud,depth}=tower,q=[at(from,proud),at(to,proud),at(to,proud-depth),at(from,proud-depth)]
  for(let i=0;i<4;i++){
    const f=new Face(q[i],q[(i+1)%4],b),w=f.length,xs=[w*.22,w*.5,w*.78]
    const low=i?top-.4:bottom
    f.panel(w/2,low,w,y+H.body-low,0,brick,b.brick,2.56)
    cornice(f,y+H.body,0,lod)
    // Three windows above the wings, the middle one taller and arched.
    row(f,y,[xs[0],xs[2]],19.7,1.7,i,lod,0,1.1)
    f.panel(w/2,y+19.2,1.75,2.4,.02,white)
    arch(f,w/2,y+21.6,.875,.875,.02,white)
    f.pane(w/2,y+19.3,1.3,2.2,.04,2,frame)
    arch(f,w/2,y+21.5,.65,.65,.04,0x6f8794)
    if(i)continue
    f.panel(w/2,bottom,w,y+H.base-bottom,.06,stone,b.stucco,2.4)
    for(let j=1;j<4;j++)row(f,y,xs,H.sill+j*H.storey,H.row,j,lod,0)
    f.box(w/2,y+H.band,w,.28,.08,.08,white)
    // Glazed doors in a dark recess.
    f.panel(w/2,bottom,6,y+4.4-bottom,.08,dark)
    if(lod<2)for(let k=0;k<4;k++)f.pane(w/2+(k-1.5)*1.3,y+.1,1.2,3.1,.1,k%2,0x9aa3a8)
  }
  cap(b,q,y+H.body-.02,tile)
  belvedere(b,at((from+to)/2,proud-depth/2),y+H.body,lod)
  porch(front,y,bottom,lod)
  return true
}}]]}

// Shallow arched canopy on four posts. The lettering on it is not legible in
// the panoramas, so it stays blank.
function porch(f:Face,y:number,bottom:number,lod:number){
  const {centre,width,front,posts,spring,rise}=canopy,n=lod===2?4:10,l=centre-width/2
  const x=(i:number)=>l+width*i/n
  const h=(i:number)=>y+spring+rise*Math.sin(Math.PI*i/n)
  const back=tower.proud
  for(let i=0;i<n;i++){
    const [a,e,s,t]=[x(i),x(i+1),h(i),h(i+1)]
    f.poly([a,s+.4,front],[e,t+.4,front],[e,t+.4,back],[a,s+.4,back],sheet)
    f.poly([a,s,back],[e,t,back],[e,t,front],[a,s,front],sheet,.6)
    f.poly([a,s,front],[e,t,front],[e,t+.4,front],[a,s+.4,front],white)
    f.poly([a,y+spring,front-.05],[e,y+spring,front-.05],[e,t,front-.05],[a,s,front-.05],dark)
  }
  // Closed ends, seen from along the wall.
  for(const [e,out] of [[l,-1],[l+width,1]] as const){
    const [near,far]=out>0?[front,back]:[back,front]
    f.poly([e,y+spring-.3,near],[e,y+spring-.3,far],[e,y+spring+.4,far],[e,y+spring+.4,near],white,.85)
  }
  for(const px of posts)for(const d of canopy.rows)f.box(px,bottom,.3,y+spring-bottom,d+.15,.3,steel,true)
}

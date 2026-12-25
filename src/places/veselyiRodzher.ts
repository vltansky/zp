import {Face,type Batches,type Vertex} from '../masonry.ts'
import type {Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'
import {Craft,outward,vines} from './shore/craft.ts'
import {forecastle,forecastleId,hall,hallId,planters,quay,ship,shipPoint,square,terrace,terraceDeck,terraceId,
  terracePoint,terraceRails,terraceRoof,terraceTables} from './shore/plan.ts'
import {inside} from '../geography.ts'

const dark=0x3b2a20,timber=0x6a4a31,plank=0x8a6847,white=0xe6e2d6,cream=0xe9dcb8,rope=0x2f2a26
const deck=quay+2.9
const at=(s:number,t:number,y:number):Vertex=>{const [x,z]=shipPoint(s,t);return [x,y,z]}
const beam=(s:number)=>s<3?2.35+s*.133:s<11?2.75:2.75*(1-((s-11)/(ship.length-11))**2.2)
// Bulwark top: high at the stern, low amidships, rising to the bow.
const sheer=(s:number)=>quay+3.75+(s>9?((s-9)/11.8)**2*1.25:0)
const stations=[0,1.55,3.1,4.65,6.2,7.75,9.3,10.85,12.4,13.95,15.5,17,18.4,19.7,ship.length]

function hull(c:Craft,elevation:Elevation,lod:number){
  // Bands from the ground up: height, how far the side leans in, colour.
  const bands:[(s:number)=>number,number,number][]=[
    [s=>elevation(...shipPoint(s,0))-.8,.72,dark],[()=>quay+.95,.9,dark],[()=>quay+1.2,.95,timber],
    [()=>quay+2.85,1,white],[()=>quay+3.1,1.02,dark],[sheer,1,timber]]
  for(let i=1;i<stations.length;i++){
    const p=stations[i-1],q=stations[i],inner=at((p+q)/2,0,quay+2)
    for(const side of [-1,1]){
      for(let k=1;k<bands.length;k++){
        const [low,lean]=bands[k-1],[high,open,col]=bands[k]
        const point=(s:number,y:(s:number)=>number,m:number)=>at(s,side*Math.max(.04,beam(s)*m),y(s))
        c.quad(point(p,low,lean),point(q,low,lean),point(q,high,open),point(p,high,open),col,inner,1,col!==white)
      }
      const rib=(s:number)=>c.beam(at(s,side*(beam(s)*.96+.03),quay+1.1),at(s,side*(beam(s)*1.01+.03),sheer(s)),.16,.12,dark)
      if(lod<2&&i<13)rib(q)
      if(i>12)continue
      // The cabin windows between the ribs.
      const a=shipPoint(p,side*beam(p)),b=shipPoint(q,side*beam(q)),f=side>0?new Face(b,a,c.b):new Face(a,b,c.b)
      f.pane(f.length/2,quay+1.62,.72,.86,.05,2+i%5,0x9aa6a4)
      if(lod<2){f.box(f.length/2,quay+1.52,.94,.1,.09,.1,dark);f.box(f.length/2,quay+2.48,.94,.1,.09,.1,dark)}
    }
    c.quad(at(p,-beam(p),deck),at(q,-beam(q),deck),at(q,beam(q),deck),at(p,beam(p),deck),plank,at(p,0,0),1,true)
  }
  stern(c,elevation,lod)
}

function stern(c:Craft,elevation:Elevation,lod:number){
  const top=quay+5.55,inner=at(2,0,quay+2),low=elevation(...shipPoint(0,0))-.8
  // Aftercastle: raised sides, a floor, and a front bulkhead with a door.
  for(const side of [-1,1]){
    c.quad(at(0,side*2.35,sheer(0)-.05),at(4.65,side*2.75,sheer(0)-.05),at(4.65,side*2.75,top),at(0,side*2.5,top+.35),timber,inner,1,true)
    c.quad(at(0,side*2.35,sheer(0)),at(4.65,side*2.6,sheer(0)),at(4.65,side*2.6,top),at(0,side*2.38,top+.35),timber,at(2,side*6,quay+4),.8,true)
  }
  c.quad(at(0,-2.4,top-.95),at(4.65,-2.7,top-.95),at(4.65,2.7,top-.95),at(0,2.4,top-.95),plank,at(2,0,0),1,true)
  c.quad(at(4.65,-2.7,deck),at(4.65,2.7,deck),at(4.65,2.7,top-.95),at(4.65,-2.7,top-.95),timber,inner,1,true)
  // Dark planks across the transom with the rope-light name.
  const f=new Face(shipPoint(0,2.45),shipPoint(0,-2.45),c.b),L=f.length,h=top+.35-low,rows=lod?1:14
  for(let i=0;i<rows;i++)c.quad(at(-.02,2.45,low+h*i/rows),at(-.02,-2.45,low+h*i/rows),at(-.02,-2.45,low+h*(i+1)/rows),at(-.02,2.45,low+h*(i+1)/rows),
    i%3===1?0x5b402b:i%2?0x4f3724:0x553b28,inner,1,true)
  if(lod<2)for(const y of [low+.5,quay+2.5,top+.2])f.box(L/2,y,L+.3,.16,.1,.14,dark)
  for(const x of [.12,L-.12])f.box(x,low,.24,h,.12,.16,dark)
  f.text('ВЕСЁЛЫЙ',L/2,quay+3.9,1.05,.1,0xffd98a,true)
  f.text('РОДЖЕР',L/2,quay+2.85,1.05,.1,0xffd98a,true)
  for(const x of [L/2-1.35,L/2,L/2+1.35]){
    f.box(x,quay+1.25,1.02,1.12,.08,.1,dark);f.pane(x,quay+1.33,.84,.96,.1,3,0xb9b08c)
  }
}

function rigging(c:Craft,lod:number){
  const tops=[quay+17.4,quay+16.3],[a,b]=ship.masts
  for(const [i,s] of [a,b].entries()){
    const top=tops[i],mast=(y:number):Vertex=>at(s,0,y)
    c.spar(mast(deck),mast(quay+10.8),.22,.17,timber,lod?5:8)
    c.spar(mast(quay+10.8),mast(top),.14,.07,timber,lod?4:6)
    for(const [y,half,r] of [[10.2,6.6,.13],[14.4,4.6,.1]] as const)for(const side of [-1,1])
      c.spar(at(s+.24,0,quay+y),at(s+.24,side*half,quay+y),r,r*.55,timber,lod?4:6)
    // Barrel for the lookout.
    const y=quay+11.4,n=lod?6:10
    for(let k=0;k<n;k++){
      const p=(r:number,h:number,j:number)=>{const g=j/n*Math.PI*2;return at(s+Math.cos(g)*r,Math.sin(g)*r,y+h)}
      const lower=[p(.5,0,k),p(.5,0,k+1)],middle=[p(.66,.55,k),p(.66,.55,k+1)],upper=[p(.6,1.1,k),p(.6,1.1,k+1)]
      const col=k%2?0x7a5636:0x6c4a2d
      c.sheet(lower[1],lower[0],middle[0],middle[1],col);c.sheet(middle[1],middle[0],upper[0],upper[1],col)
      c.sheet(lower[0],lower[1],mast(y),mast(y),dark)
    }
    if(lod===2)continue
    for(const side of [-1,1]){
      const feet=[-1.2,-.4,.4,1.2],foot=(u:number)=>at(s+u,side*(beam(s)+.08),sheer(s)),head=at(s,side*.16,y)
      for(const u of feet)c.spar(foot(u),head,.028,.02,rope,3)
      if(!lod)for(let j=1;j<14;j++){
        const t=j/15,mix=(p:Vertex):Vertex=>[0,1,2].map(k=>p[k]+(head[k]-p[k])*t) as Vertex
        c.spar(mix(foot(-1.2)),mix(foot(1.2)),.018,.018,rope,3)
      }
      for(const [h,half] of [[10.2,6.6],[14.4,4.6]] as const)c.spar(at(s+.24,side*half,quay+h),mast(quay+h+1.9),.02,.02,rope,3)
    }
  }
  const tip=at(27.4,0,quay+6.6)
  c.spar(at(17.6,0,quay+3.9),tip,.19,.08,timber,lod?4:7)
  c.spar(at(a,0,tops[0]-.4),at(b,0,tops[1]-.4),.022,.022,rope,3)
  c.spar(at(b,0,tops[1]-.4),tip,.022,.022,rope,3);c.spar(at(b,0,quay+11),at(24,0,quay+5.6),.022,.022,rope,3)
  c.spar(at(a,0,tops[0]-.4),at(.1,0,quay+5.9),.022,.022,rope,3)
  const y=tops[0]-1.15,flag=(s:number,v:number,h:number,side=0)=>at(s,v+side,y+h)
  c.sheet(flag(a,.1,0),flag(a+.2,1.5,-.12),flag(a+.2,1.5,.83),flag(a,.1,.95),0x17171a,1)
  if(lod<2)for(const side of [-.04,.04]){
    const f=(v:number,h:number)=>flag(a+.11+side,v,h)
    c.sheet(f(.62,.42),f(.98,.38),f(.98,.68),f(.62,.7),0xe8e6df,1);c.sheet(f(.45,.2),f(1.12,.3),f(1.12,.36),f(.45,.28),0xe8e6df,1)
  }
}

// A cream ribbed roof shaped like a scallop shell spread towards the square.
function dome(c:Craft,lod:number){
  const n=lod===2?18:36,levels=lod===2?[1,.7,0]:[1,.93,.76,.52,.25,0],rim=quay+4.45,rise=4.2
  const p=(i:number,r:number):Vertex=>{
    const a=i/n*Math.PI*2,between=lod<2&&i%2===1,u=9.7*r*Math.cos(a),k=Math.sin(a),v=5+(k>0?9.2:5.3)*k*r
    return [-819.55+.814*u-.58*v,rim+rise*Math.sqrt(1-r*r)+(between?.5*r**3+.1*(1-r):0),1356.9+.58*u+.814*v]
  }
  for(let i=0;i<n;i++)for(let k=1;k<levels.length;k++){
    const [r,q]=[levels[k-1],levels[k]],shade=i%2?.95:1
    const quad=[p(i,r),p(i+1,r),p(i+1,q),p(i,q)] as const
    c.quad(...quad,cream,[-822.5,rim-2,1361],shade)
    if(lod<2&&k<4)c.quad(...quad,cream,[-822.5,rim+30,1361],.62)
  }
  if(lod===2)return
  for(let i=0;i<n;i++)c.beam(p(i,1),p(i+1,1),.1,.16,0x8a6b45)
  if(!lod)for(let i=0;i<n;i+=2)for(let k=1;k<4;k++)c.beam(p(i,levels[k-1]),p(i,levels[k]),.07,.09,0xcdbd93)
}

function rail(c:Craft,a:Point,b:Point,y:number,lod:number){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/1.9))
  const p=(t:number,h:number):Vertex=>[a[0]+(b[0]-a[0])*t,y+h,a[1]+(b[1]-a[1])*t]
  c.spar(p(0,1),p(1,1),.07,.07,plank,lod?4:6)
  if(lod===2)return
  for(let i=0;i<=n;i++)c.spar(p(i/n,0),p(i/n,1.08),.075,.065,timber,5)
  for(let i=0;i<n;i++){
    c.spar(p(i/n,.12),p((i+1)/n,.92),.045,.045,plank,4)
    c.spar(p(i/n,.92),p((i+1)/n,.12),.045,.045,plank,4)
  }
}

function shipAndHall(b:Batches,elevation:Elevation,lod:number){
  const c=new Craft(b),low=Math.min(...hall.map(p=>elevation(...p)))-.4,top=quay+4.35
  for(const [i,p] of hall.entries()){
    const f=outward(p,hall[(i+1)%hall.length],hall,b),L=f.length,g=quay,n=Math.max(1,Math.round(L/2.5)),step=L/n
    f.panel(L/2,low,L,top-low,0,0x6d4c33)
    if(lod<2)for(let y=g+.2;y<top;y+=lod?.8:.4)f.box(L/2,y,L,.035,.015,.02,0x563a26)
    for(let k=0;k<n;k++){
      const door=i===1&&k===n-2
      f.box(step*(k+.5),g+(door?.05:.85),door?1.7:1.8,door?2.55:1.75,.05,.06,dark)
      f.pane(step*(k+.5),g+(door?.12:.93),door?1.5:1.62,door?2.4:1.58,.07,2+(i+k)%5,0x8c8f86)
      if(lod<2)f.box(step*k,g-.2,.18,4.4,.1,.14,dark)
    }
  }
  // Low lean-to where the hall reaches past the dome.
  const middle:Vertex=[-821.5,top+.55,1361]
  for(const [i,p] of hall.entries()){
    const q=hall[(i+1)%hall.length]
    c.quad([p[0],top,p[1]],[q[0],top,q[1]],middle,middle,0x7a6650,[-821.5,top-6,1361])
  }
  hull(c,elevation,lod);rigging(c,lod);dome(c,lod)
}

function terraceDraw(b:Batches,elevation:Elevation,lod:number){
  const c=new Craft(b),y=terraceDeck,[west,inland,east,beach]=terrace
  const f=outward(west,beach,terrace,b),L=f.length,low=Math.min(...terrace.map(p=>elevation(...p)))-.8
  for(const [i,p] of terrace.entries()){
    const e=outward(p,terrace[(i+1)%4],terrace,b)
    e.panel(e.length/2,low,e.length,y-low-.08,0,0x9c9482,b.basement)
    e.box(e.length/2,y-.16,e.length+.1,.16,.06,.1,dark)
  }
  f.text('ВЕСЁЛЫЙ РОДЖЕР',L/2,y-1.75,1.35,.05,0xe0772c)
  const top=(p:Point,h=y):Vertex=>[p[0],h,p[1]]
  c.quad(top(west),top(inland),top(east),top(beach),plank,[-830,0,1373],1,true)
  for(const [p,q] of terraceRails)rail(c,p,q,y,lod)
  // Flat dark pergola on posts.
  const roof=terraceRoof
  c.quad(top(west,roof+.16),top(inland,roof+.16),top(east,roof+.16),top(beach,roof+.16),0x4a382c,[-830,0,1373])
  c.quad(top(west,roof),top(inland,roof),top(east,roof),top(beach,roof),0x86694d,[-830,99,1373],.9)
  for(const [i,p] of terrace.entries())c.beam(top(p,roof+.06),top(terrace[(i+1)%4],roof+.06),.12,.3,0x3d2d23)
  for(let i=0;i<=5;i++)for(const d of [.28,6.6]){
    const [x,z]=terracePoint(d<1?.35+i*(L-.7)/5:Math.min(L-.6,2.9+i*(L-5)/5),d)
    c.beam([x,y,z],[x,roof,z],.17,.17,dark)
  }
  if(lod===2)return
  for(let i=1;i<9;i++){
    const [x,z]=terracePoint(L*i/9,.2),[u,v]=terracePoint(L*i/9,Math.min(7.6,1+L*i/9*1.6))
    c.beam([x,roof-.06,z],[u,roof-.06,v],.12,.14,0x4a382c)
  }
  const yaw=Math.atan2(beach[1]-west[1],beach[0]-west[0])
  for(const [x,z] of terraceTables)c.table(x,y,z,yaw,plank)
}

function forecastleDraw(b:Batches,elevation:Elevation,lod:number){
  const c=new Craft(b),y=quay+.15,low=Math.min(...forecastle.map(p=>elevation(...p)))-.5
  for(const [i,p] of forecastle.entries()){
    const e=outward(p,forecastle[(i+1)%4],forecastle,b)
    e.panel(e.length/2,low,e.length,y-low,0,0x9c9482,b.basement)
  }
  const [p,q,r,s]=forecastle.map(([x,z]):Vertex=>[x,y,z])
  c.quad(p,q,r,s,plank,[-832,0,1360],1,true)
  rail(c,forecastle[0],forecastle[1],y,lod);rail(c,forecastle[3],forecastle[0],y,lod)
  if(lod<2)for(const [x,z] of [[-834.6,1359.2],[-832.6,1356.4]])c.table(x,y,z,-.95,plank,1.3)
}

// Rose slabs set in the light paving, and the white concrete bowls.
function squareDraw(b:Batches,elevation:Elevation,lod:number){
  const c=new Craft(b),angle=.75,u=Math.cos(angle),v=Math.sin(angle),half=.62
  for(let i=-9;i<9;i++)for(let j=-9;j<9;j++){
    const s=i*4.2+(j&1?2.1:0),t=j*3.1,x=-808+s*u-t*v,z=1352+s*v+t*u
    if(Math.hypot(x+806.4,z-1340.6)<6.4)continue
    const q=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([m,n]):Point=>[x+(m*u-n*v)*half,z+(m*v+n*u)*half])
    if(!q.every(p=>inside(p[0],p[1],square)&&!inside(p[0],p[1],hall)))continue
    const [k,l,m,n]=q.map((p):Vertex=>[p[0],elevation(...p)+.03,p[1]])
    c.quad(k,l,m,n,0xa3837a,[x,-99,z])
  }
  for(const [x,z] of planters){
    const y=elevation(x,z),n=lod?6:10
    for(let i=0;i<n;i++){
      const p=(r:number,h:number,j:number):Vertex=>[x+Math.cos(j/n*Math.PI*2)*r,y+h,z+Math.sin(j/n*Math.PI*2)*r],middle:Vertex=[x,y+.3,z]
      c.quad(p(.36,-.1,i),p(.36,-.1,i+1),p(.62,.5,i+1),p(.62,.5,i),0xd9d7cf,middle)
      c.quad(p(.62,.5,i),p(.62,.5,i+1),p(.56,.62,i+1),p(.56,.62,i),0xe6e4dc,middle)
      c.quad(p(.56,.58,i),p(.56,.58,i+1),[x,y+.58,z],[x,y+.58,z],0x4a3a2c,[x,y-9,z])
      if(!lod){const q=p(.12+.05*(i*3%7),.78+.03*(i%4),i*3.7);c.beam(q,[q[0],q[1]+.07,q[2]],.09,.09,i%2?0xc2455a:0xe7c04a)}
    }
    for(const turn of [0,2.1,4.2]){
      const u=Math.cos(turn),v=Math.sin(turn)
      vines(new Face([x-u*.5,z-v*.5],[x+u*.5,z+v*.5],b),.5,y+.62,.7,.18,0,lod?2:5,.26)
    }
  }
}

export const place:Place={name:'veselyi-rodzher',buildings:[
  [hallId,{replace({b,elevation,lod}){shipAndHall(b,elevation,lod);if(lod<2)squareDraw(b,elevation,lod);return true}}],
  [terraceId,{replace({b,elevation,lod}){terraceDraw(b,elevation,lod);return true}}],
  [forecastleId,{replace({b,elevation,lod}){forecastleDraw(b,elevation,lod);return true}}]]}

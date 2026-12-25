import {boothId,boothSize,flagpoles,gatePosts,groundsPoint,lowRails,railDepth,schoolId} from './scenery/sportsSchoolPlan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation,Point} from '../types.ts'
import type {Place} from './place.ts'

const white=0xe9e8e1,trim=0xf3f2ec,plinth=0x8c3a2c,roofRed=0xa8301f,brick=0xc3a565

/** The four outward faces of a rectangle given by its front edge and depth. */
function sides(front:[Point,Point],depth:number,b:Batches){
  const f=new Face(...front,b),back=(p:Point):Point=>[p[0]+f.v*depth,p[1]-f.u*depth]
  const [p,q]=front
  return [f,new Face(q,back(q),b),new Face(back(q),back(p),b),new Face(back(p),p,b)] as const
}

function hipped(f:Face,x0:number,x1:number,depth:number,y:number,rise:number,over:number,col:number){
  const l=x0-over,r=x1+over,near=over,far=-depth-over,inset=Math.min((r-l)/2-.1,(depth+2*over)/2),mid=-depth/2,top=y+rise
  f.poly([l,y,near],[r,y,near],[r-inset,top,mid],[l+inset,top,mid],col)
  f.poly([r,y,far],[l,y,far],[l+inset,top,mid],[r-inset,top,mid],col,.8)
  f.poly([r,y,near],[r,y,far],[r-inset,top,mid],[r-inset,top,mid],col,.9)
  f.poly([l,y,far],[l,y,near],[l+inset,top,mid],[l+inset,top,mid],col,.9)
  f.poly([l,y,far],[r,y,far],[r,y,near],[l,y,near],0xcfcdc4,.6)
}

// Two tall storeys, five bays between lower blank wings, a red metal roof and a
// golden arched door. The panorama shows the street front only, the other
// sides repeat its wall and plinth.
function hall(b:Batches,building:Building,elevation:Elevation,lod:number){
  const p=building.p,front:[Point,Point]=[p[3],p[2]]
  const probe=new Face(...front,b),depth=Math.hypot(p[0][0]-p[3][0],p[0][1]-p[3][1])
  const faces=sides(front,depth,b),base=Math.min(...p.map(q=>elevation(...q))),y=Math.max(...p.map(q=>elevation(...q)))
  const L=probe.length,wing=8,wingTop=y+8.9,mainTop=y+10.6
  for(const f of faces){
    f.panel(f.length/2,base-.4,f.length,wingTop-base+.4,0,white,b.stucco)
    f.box(f.length/2,base-.4,f.length+.1,y+1.05-base+.4,.06,.08,plinth)
    f.box(f.length/2,wingTop-.35,f.length+.5,.35,.28,.3,trim)
  }
  const [f,,back]=faces,main=L-2*wing,at=L/2
  // The raised middle stands half a metre in front of the wings.
  f.box(at,base-.4,main,mainTop-base+.4,.5,depth/2,white)
  back.box(at,base-.4,main,mainTop-base+.4,.02,depth/2,white)
  f.box(at,base-.4,main+.08,y+1.05-base+.4,.56,.1,plinth)
  f.box(at,mainTop-.4,main+.7,.4,.86,.5,trim)
  f.box(at,y+4.25,main+.1,.22,.6,.12,trim)
  hipped(f,0,wing,depth,wingTop,1.35,.35,roofRed);hipped(f,L-wing,L,depth,wingTop,1.35,.35,roofRed)
  f.poly([wing-.35,mainTop,.85],[L-wing+.35,mainTop,.85],[L-wing-2.4,mainTop+2.5,-depth/2],[wing+2.4,mainTop+2.5,-depth/2],roofRed)
  back.poly([wing-.35,mainTop,.4],[L-wing+.35,mainTop,.4],[L-wing-2.4,mainTop+2.5,-depth/2],[wing+2.4,mainTop+2.5,-depth/2],roofRed,.8)
  for(const s of [-1,1]){
    const e=at+s*(main/2+.35),i=at+s*(main/2-2.4),n:[number,number,number]=[e,mainTop,.85],k:[number,number,number]=[e,mainTop,-depth-.4]
    const t:[number,number,number]=[i,mainTop+2.5,-depth/2]
    if(s>0)f.poly(n,k,t,t,roofRed,.9);else f.poly(k,n,t,t,roofRed,.9)
  }
  if(lod<2)for(let i=0;i<14;i++){
    // Standing seams of the metal sheet.
    const t=(i+.5)/14,x=at+(t-.5)*(main+.5),k=Math.max(wing+2.4,Math.min(L-wing-2.4,x))
    f.poly([x-.03,mainTop+.03,.85],[x+.03,mainTop+.03,.85],[k+.03,mainTop+2.53,-depth/2],[k-.03,mainTop+2.53,-depth/2],0x8d2719)
  }
  const bays=5,step=main/bays
  for(let i=0;i<bays;i++){
    const x=at+(i-2)*step
    f.box(x,y+4.95,2.5,4.15,.55,.06,trim)
    for(const s of [-.58,.58]){
      f.pane(x+s,y+5.1,1.06,1.8,.57,3+(i*2+(s>0?1:0))%4,0x9fb0b8)
      f.pane(x+s,y+6.95,1.06,1.95,.57,4+(i+(s>0?2:0))%4,0x9fb0b8)
    }
    if(!lod)f.box(x,y+4.86,2.7,.1,.72,.2,trim)
    if(i===2)continue
    f.box(x,y+1.55,2.3,2.1,.55,.06,trim)
    for(const s of [-.54,.54])f.pane(x+s,y+1.65,1,1.88,.57,5+(i+(s>0?1:0))%3,0x8fa0a8)
  }
  for(let i=0;i<=bays;i++)if(lod<2)f.box(wing+i*step,y+4.4,.42,mainTop-y-4.8,.62,.14,trim)
  // The door under a golden arch.
  const gold=0xb98a35,n=lod?6:12
  f.box(at,y+.1,2.2,2.6,.6,.12,gold)
  for(let i=0;i<n;i++){
    const p0=Math.PI*i/n,p1=Math.PI*(i+1)/n,r=1.5
    f.poly([at,y+2.6,.66],[at+r*Math.cos(p0),y+2.6+r*Math.sin(p0),.66],[at+r*Math.cos(p1),y+2.6+r*Math.sin(p1),.66],[at,y+2.6,.66],i%2?gold:0xc79a45)
  }
  f.pane(at-.5,y+.15,.9,2.35,.63,3,0x6f5a38);f.pane(at+.5,y+.15,.9,2.35,.63,4,0x6f5a38)
  f.box(at,y-.4,5.4,.5,1.9,1.4,0x9b9a94)
  for(const s of [-1,1]){
    const x=s<0?wing/2:L-wing/2
    for(const k of [-1.7,1.7]){
      f.box(x+k,y+1.55,1.5,1.9,.05,.05,trim);f.pane(x+k,y+1.63,1.34,1.74,.06,6,0x8fa0a8)
    }
  }
  for(const g of faces.slice(1))for(let i=0;i<Math.floor(g.length/4.2);i++){
    const x=(i+.5)*g.length/Math.floor(g.length/4.2)
    if(g===back&&Math.abs(x-at)<main/2)g.pane(x,y+5.1,2,3.6,.04,3+i%4,0x9fb0b8)
    else g.pane(x,y+5.2,1.5,2,.03,3+i%4,0x9fb0b8)
    g.pane(x,y+1.65,1.5,1.8,.04,5+i%3,0x8fa0a8)
  }
}

function pillar(b:Batches,p:Point,ahead:Point,elevation:Elevation,lod:number,tall:number){
  const l=Math.hypot(ahead[0]-p[0],ahead[1]-p[1]),u=(ahead[0]-p[0])/l*.24,v=(ahead[1]-p[1])/l*.24
  const f=new Face([p[0]-u,p[1]-v],[p[0]+u,p[1]+v],b),y=elevation(...p)
  f.box(.24,y-.3,.48,tall+.3,.24,.48,brick,true)
  f.box(.24,y+tall,.6,.1,.3,.6,0xd8d3c4,true)
  if(!lod)for(let k=1;k<tall/.16;k++)f.box(.24,y+k*.16,.49,.014,.245,.49,0xa98c52,true)
}

function gateAndYard(b:Batches,elevation:Elevation,lod:number){
  const posts=gatePosts.map(u=>groundsPoint(u,0))
  for(const [i,p] of posts.entries())pillar(b,p,posts[i+1]??groundsPoint(gatePosts[i]+1,0),elevation,lod,2.55)
  for(const [i,p] of flagpoles.entries()){
    const f=new Face(p,groundsPoint(-18+i*3.5+1,10),b),y=elevation(...p)
    f.box(0,y-.2,.09,9.4,.045,.09,0xd8dad8,true)
    if(lod===2)continue
    const x=.75,top=y+9
    if(i===2){f.box(x,top-.5,1.4,.5,.01,.02,0x2f66b5,true);f.box(x,top-1,1.4,.5,.01,.02,0xe4bf33,true)}
    else f.box(x,top-1,1.4,1,.01,.02,0xa3183a,true)
  }
  if(lod===2)return
  for(const [a,z] of lowRails){
    const f=new Face(groundsPoint(a,railDepth),groundsPoint(z,railDepth),b),n=Math.round(f.length/.8)
    for(let k=0;k<n;k++){
      const x=f.length*(k+.5)/n,y=elevation(f.x+f.u*x,f.z+f.v*x)
      f.box(x,y+.36,f.length/n,.06,.03,.06,k%2?0x23211c:0xd9a91f,true)
      if(k%3===0)f.box(x,y-.1,.05,.46,.025,.05,0xb08a22,true)
    }
  }
}

// A white classical gate booth with corner pilasters and a gable on each side.
function booth(b:Batches,building:Building,elevation:Elevation,lod:number){
  const p=building.p,y=Math.max(...p.map(q=>elevation(...q))),{height:h}=boothSize
  const faces=p.map((q,i)=>new Face(q,p[(i+1)%4],b))
  for(const f of faces){
    const L=f.length,m=L/2
    f.panel(m,y-.5,L,h+.5,0,white)
    f.box(m,y-.5,L+.24,.85,.12,.13,plinth)
    f.box(m,y+h-.3,L+.3,.16,.15,.16,trim);f.box(m,y+h-.02,L+.5,.14,.25,.26,trim)
    for(const x of [.22,L-.22])f.box(x,y+.35,.36,h-.65,.07,.08,trim)
    f.poly([-.25,y+h+.12,.25],[L+.25,y+h+.12,.25],[m,y+h+.95,.25],[m,y+h+.95,.25],white)
    // The cross gables meet over the middle of the booth.
    const reach=-(faces[(faces.indexOf(f)+1)%4].length)/2
    f.poly([m,y+h+1.02,.36],[L+.36,y+h+.12,.36],[m,y+h+1.02,reach],[m,y+h+1.02,reach],0x4a3a34)
    f.poly([-.36,y+h+.12,.36],[m,y+h+1.02,.36],[m,y+h+1.02,reach],[m,y+h+1.02,reach],0x4a3a34,.92)
    if(lod===2)continue
    f.box(m,y+.95,L-1.25,1.35,.05,.05,trim)
    if(f===faces[1])f.box(m,y+.95,L-1.5,1.25,.07,.03,0x2f63a0)
    else{f.panel(m,y+1.02,L-1.42,1.2,.055,0xc6c8c3);if(!lod)for(let k=0;k<7;k++)f.box(m,y+1.08+k*.165,L-1.42,.02,.065,.015,0xa9aca8)}
  }
}

export const place:Place={name:'sportsSchool',buildings:[
  [schoolId,{replace:({b,building,elevation,lod})=>{hall(b,building,elevation,lod);gateAndYard(b,elevation,lod);return true}}],
  [boothId,{replace:({b,building,elevation,lod})=>{booth(b,building,elevation,lod);return true}}],
]}

import {Face,type Batches} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'
import {portico,doorGlazing,canopySign} from './portico.ts'
import {atriumPoint,steps,atriumRadius,palaceParts,palacePoint,podium,storey,wingEnd} from './palacePlan.ts'

const pearl=0xe4e5df,shadow=0x252e3b,silver=0xabb6b9,blue=0x489aff
const dark=[0x284259,0x2f4a63,0x3b5772,0x38516c]
type Cap=(b:Batches,ring:Point[],top:number,tint:number)=>void

function ribbon(f:Face,y:number,n:number,h:number,depth:number,lod:number){
  const w=f.length,pitch=w/n
  f.panel(w/2,y,w,h,depth,shadow)
  for(let k=0;k<n;k++){
    f.pane((k+.5)*pitch,y+.04,pitch-.05,h-.08,depth+.035,(k+Math.floor(y*5))%12,0x859fb2)
    if(lod<2)f.panel(k*pitch+.02,y,.054,h,depth+.065,silver)
  }
}

function tower(f:Face,y:number,side:number,inner:boolean,lod:number){
  const w=f.length,c=w/2,height=13*storey
  const n=side%2?10:13,pitch=w/n
  f.panel(c,y,w,height,0,0x22364b)
  for(let j=0;j<13;j++){
    const base=y+j*storey
    f.panel(c,base,w,storey-.05,.023,dark[Math.floor(j/4)])
    if(lod<2){
      for(let k=0;k<n;k++){
        const x=(k+.5)*pitch
        if(side%2===0&&Math.abs(x-c)<3.6)continue
        f.pane(x,base+.37,pitch-.066,2.57,.055,[0,1,3,7][(j*7+k*3)%4],0x739cbb)
      }
      f.panel(c,base,w,.043,.083,0x8292a0)
    }
    if(side%2===0){
      const width=7.24
      f.panel(c,base+.02,width+.16,storey-.04,.102,shadow)
      for(let k=-1;k<=1;k++)f.pane(c+k*width/3,base+.38,width/3-.065,2.92,.14,
        [2,6,9,11,4][(j+2*k+5)%5],0x99b4c6)
      if(side===0&&j<12){
        f.box(c,base,width,.24,1.26,1.31,0x767e86,true)
        f.box(c,base+.17,width,.94,1.28,.15,pearl,true)
        if(lod<2)f.box(c,base+1.08,width+.08,.07,1.35,.25,silver)
      }
    }else if(inner&&j<11){
      f.box(c,base,6.1,.26,1.41,1.47,pearl,true)
      if(!lod){
        f.box(c,base+1.12,6.1,.062,1.38,.075,silver,true)
        for(let k=-3;k<=3;k++)f.panel(c+k,base+.23,.037,.92,1.35,silver)
      }
    }
  }
  if(lod<2)for(let k=0;k<=n;k++){
    const x=k*pitch
    if(side%2===0&&Math.abs(x-c)<3.55)continue
    f.panel(x,y,.052,height,.094,0x738698)
  }
  f.lightStrip(c,y+height-.16,w,.155,.105,blue)
}

function entrance(b:Batches,y:number,ground:Elevation,lod:number,cap:Cap){
  const pt=atriumPoint
  const grade=ground(...pt(0,steps[0])),segments=18
  const rim:Point[]=[],canopy:Point[]=[]
  for(let i=0;i<=segments;i++){
    const angle=(i/segments-.5)*Math.PI
    rim.push(pt(angle,atriumRadius))
    canopy.push(pt(angle,atriumRadius+2.5))
  }
  const canopyY=grade+4.26
  portico(b,grade,canopyY,lod)
  cap(b,canopy,canopyY,0x41687c)
  cap(b,rim,y+podium+.85,0x283a48)
  for(let i=0;i<segments;i++){
    const f=new Face(rim[i],rim[i+1],b),w=f.length
    f.panel(w/2,grade-1,w,y+podium+1.85-grade,0,0x1a3142)
    for(let j=0;j<5;j++){
      const lo=canopyY+j*(y+podium+.81-canopyY)/5
      const h=(y+podium+.81-canopyY)/5
      f.pane(w/2,lo+.03,w-.06,h-.063,.037,7,0x739cb7)
      f.panel(w/2,lo,w,.065,.085,silver)
    }
    f.panel(.02,grade,.07,y+podium+.85-grade,.1,silver)
    const door=i>=7&&i<11
    doorGlazing(f,grade+.36,canopyY,door,((i+.5)/segments-.5)*Math.PI)
    if(!lod&&door)f.box(i<9?w-.11:.11,grade+1.13,.048,1.01,.27,.13,0xd8c59c)
    const edge=new Face(canopy[i],canopy[i+1],b)
    // Each glazed sector tapers towards the rotunda. Wind it downwards
    // so the canopy stays visible when walking under the ribs.
    const inset=(edge.length-w)/2,under=canopyY-.045,glass=b.glass
    const u=i%2?.51:.01
    edge.vertex(glass,[inset,under,-2.49],0x8dd1ff,u,.52)
    edge.vertex(glass,[edge.length-inset,under,-2.49],0x8dd1ff,u+.216,.52)
    edge.vertex(glass,[edge.length,under,0],0xb1e2ff,u+.216,.728)
    edge.vertex(glass,[0,under,0],0xb1e2ff,u,.728)
    glass.quad()
    edge.panel(edge.length/2,canopyY-.19,edge.length,.25,.01,silver)
    if(!lod){
      const rib=new Face(rim[i],canopy[i],b)
      rib.box(rib.length/2,canopyY-.18,rib.length,.17,.04,.09,0x7897a5,true)
      edge.lightStrip(edge.length/2,canopyY-.18,edge.length,.046,.03,0xb5dfff)
    }
  }
  const front=new Face(palacePoint(6,-16.04),palacePoint(-6,-16.04),b)
  canopySign(b,canopyY)
  if(lod<2)for(let i=-3;i<=3;i++)
    front.lightStrip(6+i*.192,canopyY+2.04,.087,1.07+.14*(3-Math.abs(i)),-2.45,0xa2d9ee)
}

export function palace(b:Batches,building:Building,ground:Elevation,lod:number,cap:Cap){
  const heights=building.p.map(p=>ground(...p))
  const y=heights.reduce((a,h)=>a+h,0)/heights.length,bottom=Math.min(...heights)-1.4
  for(const part of palaceParts(building)){
    const {kind,ring,tint}=part,low=y+part.low,high=y+part.high
    if(kind!=='crown')cap(b,ring,high,0x535c62)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,c=w/2
      if(kind==='podium'){
        f.panel(c,bottom,w,high-bottom,0,0xd6d6cc)
        const n=Math.max(1,Math.round(w/1.72))
        for(let j=0;j<3;j++){
          const start=y+j*4.9
          ribbon(f,start+.59,n,3.21,.067,lod)
          f.panel(c,start+3.8,w,.11,.153,0x929da5)
          if(!lod)for(let k=0;k<n;k++)f.panel(k*w/n,start+3.96,.029,1.51,.027,0xaab2b3)
        }
        f.panel(c,y-1,w,1.42,.04,0x5f6366)
      }
      if(kind==='tower')tower(f,low,i,(i===1&&a[0]< -614)||(i===3&&a[0]> -614),lod)
      if(kind==='wing'){
        f.panel(c,low,w,high-low,0,tint)
        if(i<ring.length-1)for(let j=0;j<10;j++){
          const start=low+j*storey
          if(wingEnd(i,ring)){
            const x=c+(i===0?-.36:.36)
            f.panel(x,start+.79,1.54,1.93,.024,shadow)
            f.pane(x,start+.84,1.41,1.82,.037,[0,3,2,7][j%4],0x939699)
            f.panel(x,start+1.72,1.42,.065,.058,silver)
            if(!lod)for(let k=1;k<4;k++)f.panel(k*w/4,start,.023,storey,.014,0xb2b2ad)
          }else ribbon(f,start+.78,Math.max(1,Math.round(w/1.5)),1.83,.024,lod)
          f.panel(c,start,w,.054,.045,0xa0a5ab)
        }
      }
      if(kind==='bridge'){
        f.panel(c,low,w,high-low,0,tint)
        ribbon(f,low+1.06,Math.ceil(w/1.55),high-low-2.05,.045,lod)
        if(i===0)f.box(c,low,w,.32,.08,8.8,0xaeb0b0,true)
      }
      if(kind==='penthouse'){
        f.panel(c,low,w,high-low,0,tint)
        ribbon(f,low+.67,Math.ceil(w/1.8),2.12,.032,lod)
        f.lightStrip(c,high-.19,w,.17,.07,blue)
      }
      if(kind==='crown'){
        const depth=Math.hypot(a[0]-ring[(i+3)%4][0],a[1]-ring[(i+3)%4][1])
        f.poly([0,low,0],[w,low,0],[c,high,-depth*.5],[c,high,-depth*.5],tint,i%2?.69:1)
        f.lightStrip(c,low,w,.095,.08,0x72adff)
      }
    }
  }
  entrance(b,y,ground,lod,cap)
}

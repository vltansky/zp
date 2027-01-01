import {markDoor} from '../doorways.ts'
import {condenser} from '../fittings.ts'
import {Face,hash} from '../masonry.ts'
import type {Vertex} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {boiler,chimney,hallHeight,lowEnd,lowHeight,office,pipe,streetFrame} from './scenery/shkilnaDepotPlan.ts'

const brick=0xcabda6,mullion=0x552a24,glass=[0x59625f,0x6c7672,0x49514f,0x7f8883],slab=0x8d877c,
  dark=0x3a3f3e,terracotta=[0x90583f,0x87513a,0x975f45],hoop=0x3f3631,silver=0x7c8386,strut=0xa8a59b

// A twelve-sided tube between rings; winding faces outwards.
function tube(f:Face,rings:readonly (readonly [centre:Vertex,radius:number])[],axis:'up'|'along',col:(i:number)=>number,sides=12){
  const at=([x,y,d]:Vertex,r:number,i:number):Vertex=>{
    const a=2*Math.PI*i/sides,s=Math.sin(a)*r,c=Math.cos(a)*r
    return axis==='up'?[x+s,y,d+c]:[x,y-s,d+c]
  }
  for(let k=1;k<rings.length;k++)for(let i=0;i<sides;i++){
    const [a,r]=rings[k-1],[b,q]=rings[k]
    if(axis==='up')f.poly(at(a,r,i),at(a,r,i+1),at(b,q,i+1),at(b,q,i),col(k))
    else f.poly(at(a,r,i),at(b,q,i),at(b,q,i+1),at(a,r,i+1),col(k))
  }
}

function stack(f:Face,x:number,d:number,ground:number,lod:number){
  const {height,foot,mouth}=chimney,steps=lod===2?3:14
  const radius=(t:number)=>foot+(mouth-foot)*t
  tube(f,Array.from({length:steps+1},(_,i)=>[[x,ground-1+(height+1)*i/steps,d],radius(i/steps)] as const),'up',
    i=>terracotta[i%terracotta.length])
  tube(f,[[[x,ground+height-.9,d],mouth+.16],[[x,ground+height,d],mouth+.16]],'up',()=>terracotta[1])
  if(lod===2)return
  for(let y=4;y<height-2;y+=2.6)
    tube(f,[[[x,ground+y,d],radius(y/height)+.035],[[x,ground+y+.12,d],radius(y/height)+.035]],'up',()=>hoop)
  // Maintenance gallery four metres below the mouth, with its rail and ladder.
  const deck=ground+height-4.2
  tube(f,[[[x,deck,d],1.35],[[x,deck,d],2.05],[[x,deck+.1,d],2.05]],'up',()=>hoop)
  tube(f,[[[x,deck+.95,d],2.05],[[x,deck+1.03,d],2.05]],'up',()=>hoop)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    f.box(x+Math.sin(a)*2.02,deck,.05,1,d+Math.cos(a)*2.02,.05,hoop,true)
  }
  for(const s of [-.2,.2])f.box(x+s,ground+2,.05,height-6,d+foot+.12,.05,hoop,true)
}

// Rows of small panes in a coloured steel frame.
function glazing(f:Face,left:number,right:number,y:number,h:number,pitch:number,rows:number,bar:number,seed:number,lod:number){
  const n=Math.max(1,Math.round((right-left)/pitch)),w=(right-left)/n
  if(lod===2){f.panel((left+right)/2,y,right-left,h,.03,glass[0]);return}
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
    const tone=hash(seed*97+i*13+j*5)
    f.panel(left+(i+.5)*w,y+j*h/rows,w,h/rows,.03,glass[Math.floor(tone*glass.length)])
  }
  for(let i=0;i<=n;i++)f.box(left+i*w,y,.13,h,.1,.09,bar)
  for(let j=0;j<=rows;j++)f.box((left+right)/2,y+j*h/rows-.03,right-left,.06,.08,.06,j===2?bar:dark)
  if(lod===0)for(let i=0;i<n;i++)f.panel(left+(i+.5)*w,y,.035,h,.05,dark)
}

function heating(f:Face,x:(s:number)=>number,grade:(s:number)=>number,lod:number){
  const {from,to,out,radius,lift,loop,rise}=pipe,line:number[]=[from]
  for(let s=from+4;s<to;s+=4)line.push(s)
  line.push(to)
  const level=(s:number)=>grade(s)+lift
  const run=(a:number,b:number,up:number)=>{
    const stops=[a,...line.filter(s=>s>a&&s<b),b]
    const list=stops.map((s):[Vertex,number]=>[[x(s),level(s)+up,out],radius])
    tube(f,x(b)>x(a)?list:list.reverse(),'along',k=>k%2?silver:0x868d90,lod===2?6:12)
  }
  run(from,loop[0],0);run(loop[1],to,0);run(loop[0],loop[1],rise)
  for(const s of loop)tube(f,[[[x(s),level(s)-radius,out],radius],[[x(s),level(s)+rise+radius,out],radius]],'up',()=>silver,lod===2?6:12)
  if(lod===2)return
  for(let s=from+3;s<to;s+=6.5)if(s<loop[0]-1||s>loop[1]+1)
    f.box(x(s),grade(s)-.4,.55,lift-radius+.45,out+.4,.8,strut)
  for(const s of [21,22.4])f.box(x(s),level(s)+radius,.16,.75,out+.08,.16,dark,true)
}

const boilerShell:BuildingHooks['shell']=({b,ring,y,bottom,lod,cap,elevation,roof})=>{
  const frame=streetFrame(ring)
  if(ring.length!==4||frame.length<60)return false
  const base=y-.2,low=base+lowHeight,high=base+hallHeight
  ring.forEach((a,i)=>{
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,long=w>40
    f.setGrade(elevation(...a),elevation(...ring[(i+1)%4]),high)
    const front=i===frame.edge
    // The rear wall runs the other way, so its low part starts at the far end.
    const lowFirst=front?frame.forward:!frame.forward
    const x=(s:number)=>lowFirst?s:w-s
    const span=(from:number,to:number,top:number)=>
      f.panel((x(from)+x(to))/2,bottom,to-from,top-bottom,0,brick,b.brick,2.56)
    if(!long){
      const north=Math.min(a[0],ring[(i+1)%4][0])<ring.reduce((m,q)=>Math.min(m,q[0]),Infinity)+1
      const top=north?low:high
      f.panel(w/2,bottom,w,top-bottom,0,brick,b.brick,2.56)
      f.box(w/2,top-.2,w+.3,.24,.2,.3,slab)
      if(!north)glazing(f,3,w-3,base+1.5,hallHeight-2.3,2,5,mullion,i,lod)
      return
    }
    span(0,lowEnd,low);span(lowEnd,w,high)
    f.box(x(lowEnd/2),low-.2,lowEnd,.24,.25,.35,slab)
    f.box((x(lowEnd)+x(w))/2,high-.2,w-lowEnd,.24,.25,.35,slab)
    // Bays between brick piers in the low part, one steel wall in the hall.
    const pier=5.9
    for(let k=0;k<4;k++){
      const s=6.6+k*pier,p=[x(s),x(s+pier-.65)].sort((m,n)=>m-n)
      glazing(f,p[0],p[1],base+1.15,lowHeight-1.6,1.75,3,0x4b4f4c,k+7,lod)
      if(lod<2)f.box(x(s-.32),base-.6,.62,lowHeight+.3,.22,.24,brick)
    }
    const hall=[x(lowEnd+.5),x(w-1.2)].sort((m,n)=>m-n)
    glazing(f,hall[0],hall[1],base+1.55,hallHeight-2.1,1.85,6,mullion,i+31,lod)
    if(!front)return
    const grade=(s:number)=>elevation(f.x+x(s)*f.u,f.z+x(s)*f.v)
    f.box(x(3.4),grade(3.4)-.05,1,2.1,.06,.08,0x8f979a)
    markDoor(f,'door',x(3.4),grade(3.4))
    f.box(x(3.4),base+3,.95,1.95,.06,.08,0x868d90)
    if(lod<2){
      f.box(x(3),base+2.86,3.4,.12,1.15,1.15,dark)
      f.box(x(3),base+3.75,3.4,.05,1.13,.05,dark,true)
      const top=base+2.9,foot=grade(-.6)
      for(let k=0;k<11;k++)f.box(x(1.3-k*.2),foot+(top-foot)*(10-k)/11,.24,.05,1.12,.75,dark,true)
    }
    heating(f,x,grade,lod)
    const [s,out]=frame.local(chimney.p)
    stack(f,x(s),out,elevation(...chimney.p),lod)
    if(lod<2)f.box(x(18),low,6,1.35,-7,4,0x4a4743)
  })
  const cut=lowEnd/frame.length,p=ring,i=frame.edge,at=(a:number,b:number,t:number)=>
    [p[a][0]+(p[b][0]-p[a][0])*t,p[a][1]+(p[b][1]-p[a][1])*t] as [number,number]
  const t=frame.forward?cut:1-cut,A=i,B=(i+1)%4,C=(i+2)%4,D=(i+3)%4,near=at(A,B,t),far=at(D,C,t)
  const first=[p[A],near,far,p[D]],second=[near,p[B],p[C],far]
  cap(b,first,frame.forward?low:high,roof);cap(b,second,frame.forward?high:low,roof)
  // Step between the two roofs, seen over the low part.
  const step=frame.forward?new Face(far,near,b):new Face(near,far,b)
  step.panel(step.length/2,low-.3,step.length,high-low+.3,0,brick,b.brick,2.56)
  return true
}

const tile=0xe0dfd5,seam=0xb9b7ab,bare=0x9a8a76,blue=0x1f3f8f
const officeShell:BuildingHooks['shell']=({b,ring,y,bottom,top,lod,cap,elevation,roof})=>{
  const frame=streetFrame(ring)
  if(ring.length!==4||frame.length<50)return false
  const rise=3.3,first=y+.35
  ring.forEach((a,i)=>{
    const end=ring[(i+1)%4],f=new Face(a,end,b),w=f.length,front=i===frame.edge
    f.setGrade(elevation(...a),elevation(...end),top)
    f.panel(w/2,bottom,w,top-bottom,0,tile)
    // Small glazed tiles read as a fine grid up close.
    if(lod===0){
      for(let v=bottom+.4;v<top-.2;v+=.4)f.panel(w/2,v,w,.018,.008,seam)
      for(let u=.4;u<w;u+=.4)f.panel(u,bottom,.018,top-bottom,.008,seam)
    }
    f.box(w/2,top-.12,w+.16,.16,.1,.2,seam)
    if(w<20){
      for(let k=1;k<4;k++)f.pane(w*.5,first+k*rise+.9,1.5,1.6,.04,k*3)
      return
    }
    const x=(s:number)=>frame.forward===front?s:w-s
    const n=Math.round((w-2)/3),bay=(w-2)/n
    for(let k=front?1:0;k<4;k++){
      const sill=first+k*rise+.85
      // Continuous window bands with grey infill between the sashes.
      f.panel(w/2,sill-.05,w-2,1.75,.02,0x6d6a62)
      for(let j=0;j<n;j++){
        const seed=k*31+j*7+i
        if(hash(seed)>.93)continue
        f.pane(1+(j+.5)*bay,sill,bay-.22,1.65,.05,seed%12,0xe6e8e4)
        if(lod<2&&hash(seed*3+1)>.8)condenser(f,1+(j+.5)*bay,sill-.72,lod===0)
      }
    }
    // Shed tiles, mostly along the parapet.
    if(lod<2)for(let j=0;j<26;j++){
      const s=1+hash(j*17+i)*(w-3),v=hash(j*29+3)
      f.panel(s,top-.35-v*v*1.5-.3,.3+hash(j)*1.5,.15+hash(j+9)*.35,.012,bare)
    }
    if(!front)return
    // White glazed entrance hall at the tram stop end under a blue fascia.
    const right=17,at=x(right/2+.4),floor=Math.max(elevation(f.x+at*f.u,f.z+at*f.v),y-.6)
    f.box(at,floor-.4,right,3.3,.75,.8,0xe9eae7)
    const m=9,q=(right-.4)/m
    for(let j=0;j<m;j++)f.pane(at+(j-(m-1)/2)*q,floor+.12,q-.16,2.55,.77,5,0xf0f3f2)
    f.box(at,floor+2.85,right+.5,1.05,.98,1.02,blue)
    if(lod<2)f.text('Запоріжелектротранс',at,floor+3.05,.68,1,0xffffff)
    markDoor(f,'door',at,floor)
    for(let s=right+3;s<w-2;s+=3.2)f.pane(x(s),first+.7,2.5,1.75,.04,Math.round(s)%12,0xdfe2de)
  })
  cap(b,ring,top,roof)
  return true
}

export const place:Place={name:'shkilna-depot',buildings:[[boiler,{shell:boilerShell}],[office,{shell:officeShell}]]}

import {hash,Face,type Batches,type Vertex} from '../masonry.ts'
import {glassSheet} from '../glassSheet.ts'
import type {BuildingHooks,Place} from './place.ts'
import {bay,blueHouseId,chamfer,greenSiloId,greySiloId,mansionEnd,mansionId,mill,officeFrom,officeId,officeTo,street,type Frame} from './scenery/serikovaPlan.ts'

type Shell=Parameters<NonNullable<BuildingHooks['shell']>>[0]

// The Koop mansion with the TB dispensary, the office at 30 and the mill by the
// railway bridge. Read from the August 2016 panoramas and photographs of
// 2014–2023, see docs/places/serikova.md.
const brick=0xb7a68b,stone=0xa3937a,pale=0xc3b59b,slate=0x4b4e52,metal=0x73777a,white=0xecebe5,iron=0x35383a

type Quad=[Vertex,Vertex,Vertex,Vertex]
// A hip or gable over a rectangle of the plan. The ridge runs along the longer
// side or, with `open`, straight out to the gable on that end.
function roof(b:Batches,f:Frame,[t0,t1,d0,d1]:number[],y:number,rise:number,color:number,open?:'d0'){
  const mesh=b.plain,long=t1-t0>d1-d0,half=Math.min(t1-t0,d1-d0)/2
  const tm=(t0+t1)/2,dm=(d0+d1)/2
  const ridge:[number,number][]=open?[[tm,d0],[tm,d1]]:long?[[t0+half,dm],[t1-half,dm]]:[[tm,d0+half],[tm,d1-half]]
  const put=(points:[number,number,number][],shade:number)=>{
    const start=mesh.positions.length/3
    for(const [t,d,h] of points){const [x,z]=f(t,d);mesh.vertex(x,h,z,color,0,0,shade)}
    // Every slope is listed so that its outside looks up.
    for(let i=2;i<points.length;i++)mesh.indices.push(start,start+i-1,start+i)
  }
  const [r,s]=ridge,p=y+rise
  if(open||!long){
    put([[t0,d0,y],[r[0],r[1],p],[s[0],s[1],p],[t0,d1,y]].reverse() as [number,number,number][],.94)
    put([[t1,d1,y],[s[0],s[1],p],[r[0],r[1],p],[t1,d0,y]].reverse() as [number,number,number][],1)
    if(!open)put([[t1,d0,y],[r[0],r[1],p],[t0,d0,y]].reverse() as [number,number,number][],1.04)
    put([[t0,d1,y],[s[0],s[1],p],[t1,d1,y]].reverse() as [number,number,number][],.9)
  }else{
    put([[t1,d0,y],[s[0],s[1],p],[r[0],r[1],p],[t0,d0,y]].reverse() as [number,number,number][],1.04)
    put([[t0,d1,y],[r[0],r[1],p],[s[0],s[1],p],[t1,d1,y]].reverse() as [number,number,number][],.9)
    put([[t0,d0,y],[r[0],r[1],p],[t0,d1,y]].reverse() as [number,number,number][],.94)
    put([[t1,d1,y],[s[0],s[1],p],[t1,d0,y]].reverse() as [number,number,number][],1)
  }
}
/** A wall seen from outside: from the left end to the right one. */
const wall=(b:Batches,f:Frame,a:[number,number],c:[number,number])=>new Face(f(...a),f(...c),b)

function sash(f:Face,x:number,y:number,w:number,h:number,seed:number){
  f.panel(x,y-.04,w+.1,h+.08,.03,white)
  f.roomWindow(x,y,w,h,.045,[0,3,6,9][Math.floor(hash(seed)*4)],0xf6f5ef)
}
function pedimented(f:Face,x:number,y:number,h:number,seed:number,lod:number,round=false){
  const w=1.25
  if(lod===2){sash(f,x,y,w,h,seed);f.box(x,y+h+.12,w+.84,.4,.18,.2,stone);return}
  f.box(x,y-.14,w+.7,.14,.14,.16,stone)
  for(const s of [-1,1])f.box(x+s*(w/2+.16),y,.2,h+.12,.08,.1,pale)
  f.box(x,y-.75,w+.1,.5,.05,.07,stone)
  sash(f,x,y,w,h,seed)
  const e=w/2+.42,b=y+h+.12
  f.box(x,b,2*e,.14,.2,.22,stone)
  const tip=b+(round?.5:.62)
  if(round){
    const p=(k:number):Vertex=>[x-e*Math.cos(Math.PI*k/6),b+.14+.42*Math.sin(Math.PI*k/6),.16]
    for(let k=0;k<6;k++)f.poly([x,b+.14,.16],p(k+1),p(k),[x,b+.14,.16],pale)
  }else{
    f.poly([x-e,b+.14,.12],[x+e,b+.14,.12],[x,tip,.12],[x,tip,.12],pale)
    for(const s of [-1,1]){
      const q:Quad=[[x,tip-.08,.22],[x+s*e,b+.12,.22],[x+s*e,b+.24,.22],[x,tip+.06,.22]]
      if(s>0)f.poly(...q,stone);else f.poly(q[1],q[0],q[3],q[2],stone)
    }
  }
}
function groundWindow(f:Face,x:number,y:number,seed:number,lod:number){
  sash(f,x,y,1.2,1.65,seed)
  if(lod>1)return
  for(const [u,c] of [[-.36,stone],[0,pale],[.36,stone]] as const)f.box(x+u*1.15,y+1.66,.34,u?.36:.5,.12,.14,c)
  if(!lod)for(let u=-.5;u<=.51;u+=.2)f.panel(x+u,y,.025,1.65,.09,0xdfe0dc)
}
function shell(f:Face,bottom:number,y:number,top:number,lod:number,crown=true){
  const w=f.length,m=w/2
  f.panel(m,bottom,w,top-bottom,0,brick,f.batches.brick,2.6,.96)
  f.box(m,bottom,w,y+.45-bottom,.1,.12,0x8f8576)
  // Rusticated courses of the ground floor.
  if(lod<2)for(let v=.85;v<3.2;v+=.42)f.panel(m,y+v,w,.07,.012,0x8d7f69)
  f.box(m,y+3.35,w,.16,.12,.14,stone);f.box(m,y+3.95,w,.12,.09,.11,stone)
  if(!crown)return
  f.box(m,top-.75,w,.12,.09,.11,stone)
  f.box(m,top-.26,w+.12,.26,.42,.5,stone,true)
  if(!lod)for(let x=.4;x<w-.2;x+=.85)f.box(x,top-.6,.2,.34,.28,.3,pale)
}
function row(f:Face,places:number[],y:number,seed:number,lod:number){
  for(const [i,x] of places.entries()){
    groundWindow(f,x,y+1,seed+i,lod)
    pedimented(f,x,y+4.65,2.1,seed+i+20,lod,i%2===1)
  }
}
const spaced=(w:number,step:number)=>{
  const n=Math.max(1,Math.floor(w/step))
  return Array.from({length:n},(_,i)=>w*(i+.5)/n)
}

// The three-storey bay on the street: an iron balcony and a stepped gable.
function gable(b:Batches,y:number,bottom:number,eaves:number,lod:number){
  const f=wall(b,street,[bay[1],-1],[bay[0],-1]),w=f.length,m=w/2,top=y+12
  shell(f,bottom,y,top,lod)
  for(const [i,x] of [m-2.7,m,m+2.7].entries()){
    groundWindow(f,x,y+1,i,lod);pedimented(f,x,y+4.65,2.1,40+i,lod,i===1)
    pedimented(f,x,y+8.55,1.95,50+i,lod,i===1)
  }
  for(const s of [-1,1])f.box(m+s*(m-.3),y+4.1,.5,7.2,.12,.14,pale)
  const r=y+8.1
  f.box(m,r-.18,3.1,.18,1.15,1.15,stone,true)
  for(const s of [-1,1])f.box(m+s*1.2,r-.75,.22,.58,.75,.75,stone,true)
  if(lod===2)f.panel(m,r,3,.9,1.1,0xb9b8ae)
  else{
    f.box(m,r+.9,3.05,.05,1.14,.05,0xc9c8be,true)
    for(let u=-1.5;u<=1.51;u+=.2)f.panel(m+u,r,.05,.9,1.1,0xc9c8be)
    for(const s of [-1,1]){f.box(m+s*1.5,r,.04,.9,1.1,1.1,0xb0afa5,true);f.panel(m+s*.75,r+.35,.5,.22,1.12,0xd9d8ce)}
  }
  for(const s of [-1,1]){
    const side=s<0?wall(b,street,[bay[1],6],[bay[1],-1]):wall(b,street,[bay[0],-1],[bay[0],6])
    side.panel(side.length/2,bottom,side.length,top-bottom,0,brick,b.brick,2.6,.92)
    side.box(side.length/2,top-.26,side.length,.26,.42,.5,stone,true)
  }
  const back=wall(b,street,[bay[0],6],[bay[1],6])
  back.panel(back.length/2,eaves-1,w,top-eaves+1,0,brick,b.brick,2.6,.9)
  back.poly([0,top,0],[w,top,0],[m,top+4.4,0],[m,top+4.4,0],brick,.88)
  // Attic: a stepped triangle with a block of two arched niches.
  f.poly([.1,top,.02],[w-.1,top,.02],[m,top+4.6,.02],[m,top+4.6,.02],pale,.95)
  const block=top+2.5
  f.box(m,top,4.3,2.5,.16,.3,brick,true)
  f.box(m,block-.1,4.8,.24,.36,.5,stone,true)
  for(const s of [-1,1]){
    f.box(m+s*1.95,top,.4,2.4,.24,.2,pale,true)
    f.panel(m+s*.72,top+.5,.72,1.1,.18,0x2b2927)
    const p=(k:number):Vertex=>[m+s*.72-.36*Math.cos(Math.PI*k/6),top+1.6+.36*Math.sin(Math.PI*k/6),.18]
    for(let k=0;k<6;k++)f.poly([m+s*.72,top+1.6,.18],p(k+1),p(k),[m+s*.72,top+1.6,.18],0x2b2927)
    f.box(m+s*.72,top+1.98,.9,.13,.24,.1,stone)
    // Raking coping, corner posts and the finial.
    const lo=top+.1,hi=top+4.75,e=m+s*m
    const q:Quad=[[m,hi-.5,.24],[e,lo-.4,.24],[e,lo,.24],[m,hi,.24]],t:Quad=[[m,hi,.24],[e,lo,.24],[e,lo,-.2],[m,hi,-.2]]
    if(s>0){f.poly(...q,stone);f.poly(...t,stone,1.05)}else{f.poly(q[1],q[0],q[3],q[2],stone);f.poly(t[1],t[0],t[3],t[2],stone,1.05)}
    f.box(m+s*(m-.3),top-.02,.6,1.1,.2,.6,brick,true);f.box(m+s*(m-.3),top+1.05,.76,.16,.28,.76,stone,true)
  }
  f.box(m,top+4.5,.5,.6,.24,.5,stone,true)
  roof(b,street,[bay[0]-.2,bay[1]+.2,-.7,6.2],top-.02,4.35,metal,'d0')
}

function turret(b:Batches,y:number,bottom:number,top:number,lod:number){
  const f=wall(b,street,[chamfer,0],[0,chamfer]),w=f.length,m=w/2,deep=w+.1
  shell(f,bottom,y,top,lod)
  groundWindow(f,m,y+1,70,lod);pedimented(f,m,y+4.65,2.1,71,lod)
  f.box(m,top,w+.1,1.5,.1,deep,brick,true)
  if(lod<2)for(const u of [-.8,0,.8]){f.box(m+u,top+.45,.5,.5,.13,.1,0x2f2d2b);}
  f.box(m,top+1.4,w+.7,.24,.4,deep+.6,stone,true)
  f.box(m,top+1.64,1.5,.75,.2,.4,pale,true)
  f.poly([m-.95,top+2.39,.2],[m+.95,top+2.39,.2],[m,top+2.95,.2],[m,top+2.95,.2],stone)
  // Steep slate mansard with light metal hips and an iron crest.
  const base=top+1.64,peak=base+4.3,r=deep/2,small=.62,c=.1-r
  const at=(i:number,k:number,h:number):Vertex=>[m+[-1,1,1,-1][i%4]*k,h,c+[1,1,-1,-1][i%4]*k]
  for(let i=0;i<4;i++){
    f.poly(at(i,r,base),at(i+1,r,base),at(i+1,small,peak),at(i,small,peak),slate,[1,.88,.8,.92][i])
    if(lod===2)continue
    for(const [j,s] of [[i,1],[i+1,-1]]){
      const inset=(v:Vertex,o:number):Vertex=>i%2?[v[0],v[1],v[2]-(i===1?1:-1)*s*o]:[v[0]+(i?-1:1)*s*o,v[1],v[2]]
      const a=at(j,r+.02,base),e=at(j,small+.02,peak),q:Quad=s>0?[a,inset(a,.24),inset(e,.13),e]:[inset(a,.24),a,e,inset(e,.13)]
      f.poly(...q,0xb9bfc2)
    }
  }
  f.box(m,peak,2*small+.2,.12,c+small+.1,2*small+.2,0x9da3a6,true)
  if(lod)return
  for(const u of [-1,-.5,0,.5,1])for(const v of [-1,1]){
    f.box(m+u*small,peak+.12,.04,.55,c+v*small+.02,.04,iron,true)
    if(Math.abs(u)!==1)f.box(m+v*small,peak+.12,.04,.55,c+u*small+.02,.04,iron,true)
  }
  for(const v of [-1,1]){f.box(m,peak+.5,2*small,.04,c+v*small+.02,.04,iron,true);f.box(m+v*small,peak+.5,.04,.04,c+small,2*small,iron,true)}
}

function mansion({b,ring,y,bottom,lod,cap}:Shell){
  const top=y+8.5
  // The roof starts behind the cornice, which leaves room for the cut corner.
  cap(b,ring,top,metal)
  roof(b,street,[1.2,mansionEnd-.2,1.2,14.9],top,2.5,metal)
  roof(b,street,[13.6,26.5,8,30.5],top,2.45,metal)
  const left=wall(b,street,[mansionEnd,0],[bay[1],0]);shell(left,bottom,y,top,lod);row(left,spaced(left.length,3.1),y,80,lod)
  const right=wall(b,street,[bay[0],0],[chamfer,0]);shell(right,bottom,y,top,lod);row(right,[right.length/2],y,90,lod)
  gable(b,y,bottom,top,lod);turret(b,y,bottom,top,lod)
  // The garden side: the door with a tin canopy, then a wall with a small gable.
  const side=wall(b,street,[0,chamfer],[0,15.15]),w=side.length
  shell(side,bottom,y,top,lod);row(side,[1.5],y,100,lod)
  pedimented(side,4.6,y+4.65,2.1,103,lod)
  side.panel(4.6,y+.15,1.5,2.35,.06,0x9fa3a3);side.panel(4.6,y+.2,.03,2.2,.075,0x5f6364)
  side.box(4.6,bottom,2.4,y+.15-bottom,1.2,1.2,0x9b958a,true)
  const arch=(k:number,d:number):Vertex=>[4.6-1.25*Math.cos(Math.PI*k/6),y+2.65+.55*Math.sin(Math.PI*k/6),d]
  for(let k=0;k<6;k++){
    side.poly(arch(k,1.3),arch(k+1,1.3),arch(k+1,.05),arch(k,.05),0x7c4438)
    side.poly(arch(k+1,1.3),arch(k,1.3),arch(k,.05),arch(k+1,.05),0x5b352d)
  }
  const g=w-3.4
  side.box(g,y+4.1,5.6,.1,.16,.18,stone)
  for(const s of [-1,1])side.box(g+s*2.6,y+.5,.5,8,.14,.16,pale)
  for(const u of [-1.3,1.3])groundWindow(side,g+u,y+1,110+u,lod)
  for(const u of [-1.55,0,1.55])side.panel(g+u,y+4.6,1,2.1,.04,u?0x9d8d74:0x8f8069)
  side.poly([g-3,top,.1],[g+3,top,.1],[g,top+2.8,.1],[g,top+2.8,.1],pale)
  for(const s of [-1,1]){
    const q:Quad=[[g,top+2.45,.3],[g+s*3,top-.1,.3],[g+s*3,top+.17,.3],[g,top+2.9,.3]]
    if(s>0)side.poly(...q,stone);else side.poly(q[1],q[0],q[3],q[2],stone)
  }
  side.poly([g+3,top,.1],[g-3,top,.1],[g,top+2.8,.1],[g,top+2.8,.1],brick,.8)
  side.text('28',w-7.2,y+3.5,.5,.05,0x26282a)
  if(lod<2){
    side.panel(6.4,y+1.5,.75,.5,.05,0x2c5f9a);side.panel(6.4,y+1.62,.55,.05,.06,0xf0f2f4);side.panel(6.4,y+1.76,.55,.05,.06,0xf0f2f4)
  }
  // The yard walls are out of sight in every picture: the same rows of windows.
  const yard:[number,number][]=[[0,15.15],[13.4,15.15],[13.4,30.7],[26.7,30.7],[26.7,15.15],[mansionEnd,15.15],[mansionEnd,0]]
  for(let i=1;i<yard.length;i++){
    const f=wall(b,street,yard[i-1],yard[i])
    shell(f,bottom,y,top,lod)
    if(i<yard.length-1)row(f,spaced(f.length,3.6),y,120+i*20,lod)
  }
  if(lod<2)for(const [t,d] of [[4,7.6],[20,7.6],[29,7.4],[20,23]]){
    const f=wall(b,street,[t+.5,d],[t-.5,d])
    f.box(.5,top+1.4,.8,2.3,.3,.6,0x94826b,true);f.box(.5,top+3.6,.95,.14,.38,.75,stone,true)
  }
}

// Grey two-storey office: three arches in the middle and a wavy parapet.
function office({b,y,bottom,lod}:Shell){
  const top=y+8.6,tone=0x9d9b95,light=0xb5b3ab
  roof(b,street,[officeFrom-.3,officeTo+.3,-.3,15.45],top,2.6,metal)
  roof(b,street,[officeFrom-.3,50.6,8,34.8],top,2.6,metal)
  const ring:[number,number][]=[[officeTo,0],[officeFrom,0],[officeFrom,34.5],[50.3,34.5],[50.3,15.15],[officeTo,15.15],[officeTo,0]]
  for(let i=1;i<ring.length;i++){
    const f=wall(b,street,ring[i-1],ring[i]),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,tone,b.stucco)
    f.box(m,bottom,w,y+.8-bottom,.12,.14,0x5d5c59)
    f.box(m,top-.3,w+.1,.3,.35,.45,light,true)
    if(!lod)for(let x=.3;x<w;x+=.55)f.box(x,top-.52,.26,.22,.2,.22,light)
    if(i>1){
      for(const [j,x] of spaced(w,3.7).entries())for(const v of [1.35,5])sash(f,x,y+v,1.4,1.9,200+i*20+j+v)
      continue
    }
    f.box(m,y+4.1,w,.18,.1,.12,light)
    for(const s of [-1,1])for(const v of [1.35,5]){sash(f,m+s*(m-2),y+v,1.5,2,190+s+v);f.box(m+s*(m-2),y+v-.12,1.9,.12,.12,.14,light)}
    for(const s of [-1,1])f.box(m+s*(m-3.75),y+.8,.7,top-y-1.1,.14,.16,light)
    for(const k of [-1,0,1]){
      const x=m+k*3.55,c=y+6.5,r=1.15
      f.panel(x,y+.35,2.3,3.1,.03,0x4a4845);f.box(x,y+3.45,2.8,.25,.16,.18,light)
      f.panel(x,y+.4,1.5,2.35,.05,k?0x6d5241:0x5a4031)
      f.panel(x,y+4.6,2*r,c-y-4.6,.03,0x55534f)
      const p=(j:number):Vertex=>[x-r*Math.cos(Math.PI*j/8),c+r*Math.sin(Math.PI*j/8),.03]
      for(let j=0;j<8;j++)f.poly([x,c,.03],p(j+1),p(j),[x,c,.03],0x55534f)
      sash(f,x,y+4.9,1.4,1.9,210+k)
      if(lod<2)f.box(x,y+4.55,2.3,.8,.08,.07,light,true)
    }
    f.box(m,bottom,9.6,y+.35-bottom,1.4,1.4,0x8f8d87,true)
    if(lod<2)for(let s=1;s<3;s++)f.box(m,bottom,9.6+s*.6,(y+.35-bottom)*(1-s*.33),1.4+s*.34,.36,0x9c9a94,true)
    // The parapet rises in one flat wave over the arches.
    const n=lod===2?4:12,high=(x:number)=>top+.35+1.35*Math.cos(Math.max(-1,Math.min(1,(x-m)/5.4))*Math.PI/2)**2
    for(let j=0;j<n;j++){
      const a=w*j/n,e=w*(j+1)/n
      f.poly([a,top-.05,.2],[e,top-.05,.2],[e,high(e),.2],[a,high(a),.2],light)
      f.poly([e,top-.05,-.15],[a,top-.05,-.15],[a,high(a),-.15],[e,high(e),-.15],light,.8)
      f.poly([a,high(a),.2],[e,high(e),.2],[e,high(e),-.15],[a,high(a),-.15],0xc6c4bc)
    }
    f.text('30',m+m-3.75,y+2.6,.5,.16,0x26282a)
  }
}

// Peeling green panels between pale ribs, small windows under the roof.
function greenSilo({b,top,y,bottom,lod,cap}:Shell){
  const ends=[26,70.4],wide=11.4
  const corners:[number,number][]=[[ends[1],0],[ends[0],0],[ends[0],wide],[ends[1],wide]]
  cap(b,corners.map(p=>mill(...p)),top,0x6f6d67)
  for(let i=0;i<4;i++){
    const f=wall(b,mill,corners[i],corners[(i+1)%4]),w=f.length,m=w/2,n=i%2?3:12,step=w/n
    f.panel(m,bottom,w,top-bottom,0,0x6f7f5e,b.stucco)
    f.box(m,bottom,w,y+1.2-bottom,.2,.22,0x7a7770)
    for(let j=0;j<=n;j++)f.box(Math.min(w-.25,Math.max(.25,step*j)),y,.5,top-y-.9,.22,.24,0x9a988c)
    f.box(m,top-1,w+.3,.35,.4,.5,0x76746c,true);f.box(m,top-.1,w+.2,.3,.25,.4,0x6b5a4a,true)
    for(let j=0;j<n;j++){
      const x=step*(j+.5)
      if(i%2===0&&j%2)f.panel(x,top-2.6,.9,1.2,.04,0xcfd3cf),f.panel(x,top-2.5,.7,1,.05,0x3a4648)
      // Bare plaster shows where the paint came off. The patches are invented.
      if(lod<2)for(let k=0;k<7;k++){
        const h=1+3.5*hash(i*91+j*17+k),v=y+2+(top-y-9)*hash(i*37+j*7+k*3),u=x+(hash(j*5+k*11+i)-.5)*(step-1.4)
        f.panel(u,v,.25+.6*hash(j+k*19),h,.012+k*.001,hash(j*3+k)>.4?0x848b72:0x949380)
      }
    }
    if(i===1)mural(f,y+11.5,y+27.6,lod)
  }
  const f=wall(b,mill,[34,3],[28.5,3])
  f.box(f.length/2,top,f.length,3.4,0,5.4,0x8a6a55,true);f.box(f.length/2,top+3.4,f.length+.5,.2,.25,5.9,0x5f5b55,true)
  f.panel(f.length/2,top+1.1,1.1,1.3,.02,0x2f3335)
  const head=wall(b,mill,[70.2,1],[61,1])
  head.box(head.length/2,top,head.length,5,0,9.4,0x748362,true);head.box(head.length/2,top+5,head.length+.5,.25,.25,9.9,0x5f5b55,true)
  for(let j=0;j<4;j++)head.panel(1.4+j*2.1,top+2.2,1,1.3,.02,0x39464a)
}

// The wall painting of 2016 is another author's work. Only its colours, the
// words and the broken chain are suggested, the face is a plain silhouette.
function mural(f:Face,low:number,high:number,lod:number){
  const w=f.length-1.3,m=f.length/2,h=high-low,l=m-w/2
  f.panel(m,low,w,h,.26,0xe7b52f)
  if(lod===2){f.panel(m,low,w,h*.4,.28,0x3f78b4);f.panel(l+w*.28,low+h*.5,w*.5,h*.45,.28,0xd79a62);return}
  const at=(u:number,v:number,d:number):Vertex=>[l+u*w,low+v*h,d]
  const band=(a:number,b:number,c:number,e:number,color:number,d:number)=>f.poly(at(0,a,d),at(1,b,d),at(1,c,d),at(0,e,d),color)
  const oval=(u:number,v:number,r:number,q:number,color:number,d:number,from=0,to=12)=>{
    const p=(k:number)=>at(u+r*Math.cos(k*Math.PI/6),v+q*Math.sin(k*Math.PI/6),d)
    for(let k=from;k<to;k++)f.poly(at(u,v,d),p(k),p(k+1),at(u,v,d),color)
  }
  band(0,0,.14,.22,0xa83a28,.28);band(.18,.1,.24,.32,0xdf7d2d,.29);band(.3,.22,.42,.48,0x2f6fb3,.28);band(.4,.33,.38,.45,0x8cc0dd,.3)
  band(.9,.87,1,1,0x4a8fc4,.28);band(.84,.8,.84,.89,0xf3d766,.29)
  // Head: hair, face, its shaded half, brows, nose and mouth.
  oval(.3,.7,.27,.2,0x33302f,.31);oval(.31,.67,.2,.17,0xd6a074,.33);oval(.31,.67,.2,.17,0xb07a54,.35,3,9)
  oval(.3,.47,.3,.09,0x2d3a5c,.32,0,6)
  for(const s of [-1,1]){oval(.31+s*.085,.715,.055,.012,0x33302f,.37);oval(.31+s*.085,.69,.03,.01,0x26211f,.37)}
  oval(.32,.635,.02,.045,0x9a6646,.37);oval(.31,.57,.06,.012,0x8b4537,.37)
  // The broken chain.
  for(let k=0;k<6;k++)if(k!==3){
    const u=.12+k*.15,v=.39-.1*Math.abs(Math.sin(k*1.3))
    oval(u,v,.085,.035,0x2b2c33,.39);oval(u,v,.05,.016,k%2?0x3f7fbd:0xd98036,.41)
  }
  f.text('СЛАВА',l+w*.76,low+h*.71,.85,.33,0xa3352b);f.text('І ВОЛЯ',l+w*.76,low+h*.63,.85,.33,0xa3352b)
  f.text('ВОЛЯ',l+w*.66,low+h*.14,1.25,.43,0xf1df7a)
}

function greySilo({b,ring,top,y,bottom,lod,cap}:Shell){
  cap(b,ring,top,0x7b7974)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2,n=Math.round(w/3.2),step=w/n
    f.panel(m,bottom,w,top-bottom,0,0xa19f97,b.stucco)
    for(let j=0;j<=n;j++)f.box(Math.min(w-.14,Math.max(.14,step*j)),y,.28,top-y-3.4,.2,.22,0x8b8982)
    if(lod<2)for(let v=2.8;v<37;v+=2.8)f.panel(m,y+v,w,.09,.015,0x76746e)
    f.box(m,top-3.5,w+.1,.3,.28,.3,0x8b8982)
    f.panel(m,top-2.7,w-.6,1.1,.03,0x3d4446)
    if(!lod)for(let x=1;x<w;x+=1.6)f.box(x,top-2.7,.12,1.1,.06,.05,0x8b8982)
    f.box(m,top-.3,w+.3,.4,.2,.4,0x8b8982,true)
    if(w<20)f.box(m,top,w-1,4,-.6,9,0x98968e,true)
    // Covered conveyor to the painted silo across the lane.
    if(looksToMill(f))f.box(w-30,y+25,2.4,2.6,8.9,8.9,0x6f675c,true)
    if(!lod&&i<2)for(const x of [w*.25,w*.7]){f.box(x,top+.1,.08,4.5,-1.5,.08,0x55565a,true);f.box(x,top+3,.5,1.2,-1.4,.2,0xc9cac8,true)}
  }
}
const looksToMill=(f:Face)=>-f.v*.3795+f.u*-.9252>.9

// Pale blue plaster coming off in patches, three rows of small dark windows.
function blueHouse({b,top,y,bottom,lod,cap}:Shell){
  const corners:[number,number][]=[[26,0],[0,0],[0,11.4],[26,11.4]]
  cap(b,corners.map(p=>mill(...p)),top,0x77756f)
  for(let i=0;i<4;i++){
    if(i===3)continue
    const f=wall(b,mill,corners[i],corners[i+1]),w=f.length,m=w/2,n=Math.max(3,Math.round(w/3.8))
    f.panel(m,bottom,w,top-bottom,0,0x9cbccb,b.stucco)
    f.box(m,bottom,w,y+.7-bottom,.1,.12,0x7d7b76)
    f.box(m,top-.2,w+.2,.24,.2,.3,0x8c8a84,true)
    for(let j=0;j<n;j++)for(const [k,[v,h]] of ([[1.2,1],[3.7,1],[6.1,1.6]] as const).entries()){
      const x=w*(j+.5)/n
      f.panel(x,y+v,1.7,h,.03,0x33393b);f.box(x,y+v+h/2,1.7,.06,.05,.04,0x6e7476)
      if(lod<2){f.box(x,y+v,.07,h,.05,.04,0x6e7476);if(hash(j*7+k*3+i)>.55)f.panel(x+(hash(j+k)-.5)*2.4,y+v-.9,.4+hash(j*3+k),.3+.5*hash(j+k*9),.012,0xb1b8b8)}
    }
  }
}

const own=(draw:(c:Shell)=>void):BuildingHooks=>({shell:c=>{draw(c);return true}})
export const place:Place={name:'serikova',buildings:[
  [mansionId,own(mansion)],
  [officeId,own(office)],
  [greenSiloId,own(greenSilo)],
  [blueHouseId,own(blueHouse)],
  [greySiloId,own(greySilo)]
]}

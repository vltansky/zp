import {railing} from './newYear/balconyPlaces.ts'
import {sheet,sidePlane,returnRail} from './cladding.ts'
import {Face,hash} from './masonry.ts'
import {pick} from './fittings.ts'

// Every flat sheathed its own balcony: raw grey and cream sheets, white
// plastic, and faded blue, green and brown paint.
const panels=[0xd4cabc,0x8c9b9c,0xbbada0,0xb5beb8,0x89918a,0xbaaca3,0x917360,
  0xe6e4dc,0x7f9cb0,0xa3b8c2,0x87998b,0x9fae93,0x74503c,0xddd9cd]
const frames=[0xe6e4db,0x856449,0xd8d6c8,0x94816d,0xf3efe5,0x7f97a4,0xf3efe5,0x6d4a36]

function access(f:Face,x:number,y:number,rise:number,seed:number,frame:number){
  const right=seed%2?1:-1
  const h=Math.min(2.32,rise-.6)
  const door=x+right*.661,light=x-right*.407
  f.panel(door,y+.021,.826,h,.036,frame)
  f.panel(door,y+.112,.701,.516,.049,0xa6a195)
  f.pane(door,y+.719,.744,h-.741,.064,5,0xd2d7d4)
  f.roomWindow(light,y+.718,1.267,h-.705,.052,seed%12)
  f.panel(light,y+.666,1.374,.063,.096,0x837f78)
}

// One uninterrupted part of a sash from the atlas. Sampling a complete
// window for each light would double the mullions and transoms.
function light(f:Face,x:number,y:number,w:number,h:number,d:number,i:number,tint:number){
  const glass=f.batches.glass
  const u=(i%4+.096)*.25,v=(3-(i>>2)+.099)*.25
  f.vertex(glass,[x-w/2,y,d],tint,u,v,.78)
  f.vertex(glass,[x+w/2,y,d],tint,u+.087,v,.78)
  f.vertex(glass,[x+w/2,y+h,d],tint,u+.087,v+.198)
  f.vertex(glass,[x-w/2,y+h,d],tint,u,v+.198)
  glass.quad()
}

// Washing on a line over the rail of an open balcony. Some of the open ones in
// the August 2016 street panoramas have it; the share here is a guess.
const cloths=[0xe9e7e2,0xe9e7e2,0x9c3b3a,0x4e6f9c,0xcfc3a9,0x3c4350,0xb7c7cf,0x7c9a72]
function washing(f:Face,x:number,y:number,width:number,depth:number,seed:number){
  if(hash(seed+401)>.4)return
  const line=y+1.72,n=3+seed%3,step=(width-.5)/n
  f.panel(x,line,width-.12,.012,depth-.06,0x8b8880)
  for(let i=0;i<n;i++){
    const s=hash(seed+i*61),w=step*(.52+.36*s),h=.38+.42*hash(seed+i*17)
    f.panel(x-width/2+.25+step*(i+.5),line-h,w,h,depth-.05+.01*(i%2),cloths[Math.floor(s*cloths.length)],f.batches.plain,3,.8)
  }
}

// Keep the existing open/enclosed decision, colour and bay spacing across
// LOD changes. The surveyed balconies of the home block bypass this pass.
export function apartmentBalcony(f:Face,x:number,y:number,width:number,rise:number,seed:number,near:boolean,low:boolean,finish?:{enclosed:boolean;skirt:number;frame:number}){
  const enclosed=finish?.enclosed??(hash(seed+79)>(low?.71:.34))
  const skirt=finish?.skirt??pick(panels,seed*7),frame=finish?.frame??pick(frames,seed+37)
  const depth=low?.89:1.08,half=width/2
  const h=Math.min(rise-.42,2.52)
  // Cells 2 and 11 share the lit atlas mask, 5 and 8 the unlit mask.
  // All lights and both returns inherit one occupancy at every LOD.
  const lit=hash(seed+311)>.67
  const atlas=lit?(seed%2?2:11):(seed%2?5:8)
  const covered=(s:number)=>hash(seed+31*s)>.84
  if(!enclosed&&hash(seed+701)<.26)railing(f.x+x*f.u-depth*.58*f.v,y,f.z+x*f.v+depth*.58*f.u,Math.atan2(-f.v,f.u))
  if(!near){
    f.box(x,y-.13,width,enclosed?h+.2:1.05,depth,depth+.02,skirt)
    if(enclosed){
      f.pane(x,y+.95,width-.09,h-1,depth+.04,atlas,0xd1d8d8)
      f.batches.glass.rooms?.balcony(f.batches.glass.positions.length/3,.35,.35)
      for(const s of [-1,1]){
        if(covered(s))continue
        const side=new Face(...sidePlane(f,x+s*half,depth,s),f.batches)
        side.pane(depth/2,y+.95,depth-.082,h-1,.028,atlas,0xbec8cc)
        f.batches.glass.rooms?.balcony(f.batches.glass.positions.length/3,0,0)
      }
    }else f.pane(x,y+.76,1.86,Math.min(1.59,rise-1.37),.066,seed%12)
    return
  }
  if(!enclosed)access(f,x,y,rise,seed,frame)
  f.box(x,y-.14,width,.148,depth+.045,depth+.06,0x958e83)
  if(!enclosed&&low){
    f.box(x,y+.887,width,.053,depth,.062,0x393d39)
    f.panel(x,y+.102,width,.057,depth,0x444745)
    for(let i=0;i<=16;i++)f.panel(x-half+.02+(width-.04)*i/16,y,.026,.91,depth-.022,0x353d3d)
    for(const s of [-1,1]){
      const u=x+s*(half-.022)
      f.box(u,y+.887,.046,.053,depth,depth,0x393d39)
      returnRail(new Face(...sidePlane(f,u,depth,s),f.batches),y,depth)
    }
    return
  }

  // Faded board siding, pressed steel and wide painted sheets, based on
  // the material families at 4A. Closures elsewhere are estimates.
  const mode=hash(seed+37),pitch=mode>.68?.083:mode>.35?-.125:.71
  const lip=pick([0x575555,0x695b53,0x504a3c],seed+19)
  f.wall?.box(x,y,width-.055,enclosed?h:.93,depth,depth)
  sheet(f,x,y+.007,width-.056,.886,depth,skirt,pitch,1.01)
  f.panel(x,y+.007,width-.044,.045,depth+.013,lip)
  f.box(x,y+.885,width,.053,depth+.034,.077,lip)
  for(const s of [-1,1]){
    const side=new Face(...sidePlane(f,x+s*(half-.028),depth,s),f.batches)
    sheet(side,depth/2,y+.007,depth,.886,0,skirt,pitch,1.01)
    side.panel(depth/2,y+.007,depth,.045,.013,lip)
    side.panel(depth/2,y+.884,depth,.053,.024,lip)
    f.panel(x+s*(half-.045),y+.037,.044,.865,depth+.014,lip)
    if(!enclosed)continue
    side.panel(depth/2,y+.933,depth,h-.933,.001,frame)
    if(covered(s))sheet(side,depth/2,y+.953,depth-.053,h-.99,.011,skirt,pitch)
    else{
      side.pane(depth/2,y+.962,depth-.081,h-1.012,.018,atlas,0xdde4de)
      f.batches.glass.rooms?.balcony(f.batches.glass.positions.length/3,0,0)
    }
  }
  if(!enclosed){
    washing(f,x,y,width,depth,seed)
    return
  }
  const cols=width>2.8?(seed%5===2?5:4):3
  const pane=(width-.108)/cols
  f.panel(x,y+.929,width-.05,h-.929,depth-.008,frame)
  for(let k=0;k<cols;k++){
    const u=x+(k-(cols-1)/2)*pane
    const idx=lit||k%2?atlas:13-atlas
    light(f,u,y+.984,pane-.046,h-1.035,depth+.003,idx,hash(seed+k*29)>.75?0xc6cdc9:0xf5f7f3)
    const a=k/cols,b=(k+1)/cols
    f.batches.glass.rooms?.balcony(f.batches.glass.positions.length/3,seed%2?a:1-a,seed%2?b:1-b)
  }
  if(hash(seed+583)>.67)f.panel(x,y+h-.36,width-.112,.048,depth+.023,frame)
  f.box(x,y+h,width+.062,.078,depth+.089,depth+.106,0x716d67)
  f.panel(x,y+.913,width,.05,depth+.05,0xc8c2b7)
}

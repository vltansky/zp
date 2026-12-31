import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {rows,schoolDoor} from './scenery/piskyPlan.ts'

const white=0xece8db,zinc=0xa4a9a5,slate=0x465154,glass=0x35474e,brick=0xa35f48
type Shell=Parameters<NonNullable<BuildingHooks['facade']>>[0]

// The source footprints run opposite to the masonry normals.
function wall({building:{p},b}:Shell,i:number){
  return new Face(p[(i+1)%p.length],p[i],b)
}

function doorway(f:Face,x:number,y:number,lod:number){
  f.panel(x,y,2.23,2.68,.102,white)
  for(const s of [-1,1]){
    f.panel(x+s*.535,y+.08,.98,2.49,.123,glass)
    if(!lod)f.box(x+s*.16,y+.83,.041,.66,.195,.08,zinc)
  }
}

// Each pavilion is one collidable building. No individual stall meshes,
// freestanding counters or sign sprites in the two pedestrian lanes.
function pavilion(roof:number):BuildingHooks{
  return {shell(c){
    // Include the 20 cm roof slab used by roofTop for single-storey kiosks.
    const {building,b,ring,y,bottom,lod,elevation,cap}=c,top=y+building.height!+.2
    cap(b,ring,top,roof)
    for(let i=0;i<4;i++){
      const f=wall(c,i),w=f.length,m=w/2
      f.panel(m,bottom,w,top-bottom,0,0xc6b8a2)
      f.box(m,top-.28,w+.12,.29,i%2?.63:.09,i%2?.71:.17,roof,true)
      if(i%2===0)continue
      const n=Math.round(w/3.8),span=w/n
      for(let k=0;k<n;k++){
        const x=(k+.5)*span,h=elevation(f.x+f.u*x,f.z+f.v*x)
        f.panel(x,h+.12,span-.22,2.18,.038,slate)
        if(lod===2)continue
        f.pane(x,h+.76,span-.44,1.35,.057,(i+k)%4,0x84969a)
        f.box(x,h+.66,span-.23,.117,.25,.29,zinc,true)
        if(!lod)f.panel(x,h+.74,.05,1.42,.08,white)
      }
    }
    return true
  }}
}

// The two-storey frontage at 27-A faces east across the paved approach.
// The roof turns at the south end. Do not reuse modern tenant lettering.
const corner:BuildingHooks={facade(c){
  const {building,b,bottom,y,top,lod,elevation}=c
  if(building.p.length!==12)return false
  for(const i of building.p.keys()){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0xc3a984)
    f.panel(m,bottom,w,y+.42-bottom,.023,0x75665a)
    f.box(m,top-.31,w+.09,.335,.18,.22,0xb7a18d,true)
    if(i!==4)continue
    const ground=elevation(f.x+.75*w*f.u,f.z+.75*w*f.v)
    f.box(m,top-.53,w+.26,.29,1.38,1.42,0xb4977e,true)
    f.panel(m,y+3.08,w,.56,.061,0x976f56)
    for(let k=0;k<14;k++){
      const x=(k+.5)*w/14
      if(k<11)f.pane(x,y+3.77,w/14-.08,top-y-4.46,.056,5+k%3,0x879ca4)
      if(k>0&&k<12&&k!==10)f.pane(x,y+.42,w/14-.085,2.54,.055,5+k%3,0x655d52)
      if(!lod)f.panel(x-w/28,y+3.65,.035,top-y-4.2,.08,slate)
    }
    f.box(w*.75,ground+2.82,5.61,.25,1.12,1.17,0x8a715f,true)
    doorway(f,w*.75,ground,lod)
    if(lod<2)f.panel(w*11/28,y+4.93,w*11/14,.053,.082,white)
  }
  return true
}}

// The 28 m projection and the long glazed wall look into the NE car park.
// The north-west loading wall is blind. May 2016 OSM distinguishes the
// name of the hall from the supermarket operator.
const amstor:BuildingHooks={facade(c){
  const {building,bottom,top,lod,elevation,y}=c
  if(building.p.length!==20)return false
  for(const i of building.p.keys()){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0xd0cdc0)
    f.panel(m,bottom,w,y+.85-bottom,.03,0x77736b)
    f.box(m,top-.28,w+.12,.3,.22,.32,zinc,true)
    if(i!==5&&i!==7){
      if(lod<2&&w>15)for(let x=3;x<w;x+=3)f.panel(x,y+.86,.049,top-y-1.18,.043,zinc)
      continue
    }
    const n=Math.round(w/2.35),bay=w/n
    f.panel(m,y+.12,w,top-y-1,.041,slate)
    for(let k=0;k<n;k++){
      const x=bay*(k+.5)
      if(i!==5||Math.abs(x-m)>3)f.pane(x,y+.3,bay-.1,2.78,.058,4+k%4,0x7e9092)
      f.pane(x,y+3.42,bay-.1,top-y-4.54,.058,4+k%4,0x73858a)
      if(lod<2)f.box(k*bay,y+.1,.095,top-y-.84,.2,.17,zinc)
    }
    f.box(m,y+3.17,w,.22,i===5?1.85:.4,i===5?1.92:.47,white,true)
    if(i===5){
      for(const s of [-1,1]){
        const x=m+s*1.23
        doorway(f,x,elevation(f.x+x*f.u,f.z+x*f.v),lod)
      }
      f.box(m,top-3.53,18.3,2.98,.29,.32,white,true)
      f.text('АМСТОР',m,top-3.11,2.25,.315,0xaa302c)
    }
  }
  return true
}}

// The August 2016 view from the west gate shows the blind brick panel,
// pale fan and vertical strips on the hall end and peaked classroom bays.
const gymnasium:BuildingHooks={facade(c){
  const {building,b,bottom,top,lod,y,elevation}=c
  if(building.p.length!==41)return false
  for(const i of building.p.keys()){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0xd0c8bb,b.brick)
    f.panel(m,bottom,w,y+.73-bottom,.018,0x365847)
    if(w<3.5)continue
    f.box(m,top-.15,w+.16,.18,.18,.25,zinc,true)
    if(i===40){
      f.panel(m,top-7.9,15.7,7.74,.037,brick,b.brick)
      f.panel(m,top-7.93,9.6,4.76,.048,white,b.brick)
      for(let k=-4;k<=4;k++){
        const h=1.87*Math.sqrt(1-(k/4.6)**2)
        f.panel(m+k*.83,top-3.2,.72,h,.058,white)
      }
      for(let k=-1;k<=1;k++)f.panel(m+2.55*k,top-7.91,1.55,3.86,.066,brick,b.brick)
    }
    const n=i===40?5:Math.max(1,Math.round((w-1.4)/2.95))
    const pitch=i===40?3.04:(w-1.4)/n
    for(let k=0;k<n;k++){
      const x=m+pitch*(k-(n-1)/2)
      for(let j=0;j<(i===40?1:4);j++){
        if(i===0&&k===1&&!j){
          const at=schoolDoor(w),h=elevation(f.x+at*f.u,f.z+at*f.v)
          doorway(f,at,h,lod)
          f.box(at,h+2.74,3.65,.24,1.62,1.67,white,true)
          continue
        }
        const v=y+1.18+j*3.44
        f.pane(x,v,pitch*.73,1.84,.05,(i+j+k)%12,0xd9e1dd)
        if(!lod)f.panel(x,v,.061,1.84,.08,white)
      }
      if(i===40||n<3)continue
      if(lod<2)f.box(x-pitch/2,y+.72,.31,top-y-.59,.16,.19,0xc2baab)
      f.panel(x,top-.82,pitch,.86,.061,brick,b.brick)
      f.poly([x-pitch/2,top,.065],[x+pitch/2,top,.065],[x,top+.54,.065],[x,top+.54,.065],brick)
    }
  }
  return true
}}

// Keep the apartment renderer, including road-facing and courtyard bays.
// The aerial shows a stepped central roof enclosure between the two decks.
const tower:BuildingHooks={facade(c){
  if(c.building.p.length!==13)return false
  const f=wall(c,0),m=f.length/2
  f.box(m,c.top-.01,7.4,2.44,-6.5,11.6,0xbeb3a3,true)
  f.box(m,c.top+2.42,7.76,.16,-6.32,12,slate,true)
  if(c.lod<2)for(const x of [m-4,m+4])f.box(x,c.top-.01,2.3,1.36,-10,4.3,zinc,true)
  return false
}}

export const place:Place={name:'pisky',buildings:[
  [112619600,corner],[113385785,amstor],[112678890,gymnasium],[385354803,tower],
  ...rows.map(r=>[r.id,pavilion(r.roof)] as const)
]}

import {Face,type Vertex} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {halfDisc} from '../turnedForms.ts'
import {canopyId,canopyPost,fronts,rows,schoolDoor} from './scenery/piskyPlan.ts'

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

// School 97 has a deep brick loggia on the west court. Keep the arcade
// within the mapped recess and the access lane clear of detached posts.
function loggia(f:Face,c:Shell,at:number){
  const w=f.length,m=w/2,h=c.top-7.1
  f.panel(m,c.bottom,w,h-c.bottom,-1.25,0x887a69,c.b.brick)
  for(const x of [0,w])f.poly([x,c.bottom,0],[x,c.bottom,-1.25],[x,h,-1.25],[x,h,0],white)
  f.box(m,h,w,7.1,.03,1.32,0xbfc0ac,true)
  const x=at*w
  doorway(f,x,c.elevation(f.x+x*f.u,f.z+x*f.v),c.lod)
  // The dark recess backs the two central leaves.
  f.box(x,c.bottom,2.46,h-c.bottom,-.012,1.29,slate,true)
  for(let k=0;k<9;k++){
    const u=(k+.5)*w/9
    f.panel(u,h+.33,w/9-.25,6.51,.051,0x9a604d,c.b.brick)
    f.pane(u,h+2.48,.81,2.15,.085,5,glass)
    if(!c.lod)f.panel(u,h+4.12,.87,.061,.097,white)
  }
  for(let k=0;k<=4;k++)f.box(.26+(w-.52)*k/4,c.bottom,.49,h-c.bottom,.034,1.33,white,true)
}

const classrooms:BuildingHooks={facade(c){
  const {building,top,bottom,y,b,lod,elevation}=c,front=fronts.get(building.id)!
  if(building.p.length!==front.size)return false
  const older=building.id===1586481,rise=(top-y-.66)/front.levels
  for(const i of building.p.keys()){
    const f=wall(c,i),w=f.length,m=w/2,main=i===front.edge
    if(main&&older){loggia(f,c,front.at);continue}
    f.panel(m,bottom,w,top-bottom,0,older?0xcac6ba:0xd9d4c9,b.brick)
    f.panel(m,bottom,w,y+.68-bottom,.022,older?0x7a5346:0x813832)
    if(w<4.5)continue
    f.box(m,top-.12,w+.1,.15,.18,.2,zinc,true)
    const short=older&&[2,6,10,12].includes(i)
    const n=short?1:!older&&i===8?6:Math.max(1,Math.round((w-1.2)/(older?4.35:3)))
    const pitch=(w-1.2)/n
    for(let k=0;k<n;k++){
      const x=.6+pitch*(k+.5)
      if(main&&(x<9.6||x>w-5))continue
      if(!older)f.panel(x,y+1.01,pitch*.69,2.65*rise,.03,brick,b.brick)
      const stair=main&&(k===3||k===10)
      if(stair){
        f.box(x,y+.6,pitch,top-y+1.59,.21,1.9,0xcac3ae,true)
        f.panel(x,y+1.26,1.05,rise*3,.23,brick,b.brick)
      }
      for(let j=0;j<front.levels;j++){
        if(stair&&j===3)continue
        const v=y+1.13+j*rise,width=short?5:stair?.94:pitch*(older?.86:.69),h=short?1.06:1.82
        f.pane(x,v,width,h,stair?.26:.067,(i+k+j)%12,0xe0dfdb)
        if(lod<2&&!stair){
          f.panel(x,v-.087,width+.18,.1,.112,zinc)
          if(!lod)for(const s of [-1,1])f.panel(x+s*width/6,v,.068,h,.105,white)
        }
      }
    }
    if(main){
      const x=w*front.at,h=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,h,8.55,5.4,.035,brick,b.brick)
      for(let k=-1;k<=1;k++){
        const u=x+2.66*k
        f.panel(u,h,2.46,4.23,.05,slate)
        halfDisc(f,u,h+4.22,1.25,.066,white,lod?6:12,1.08)
        halfDisc(f,u,h+4.22,1.08,.058,glass,lod?6:12)
        doorway(f,u,h,lod)
        for(let j=2;j<4;j++)f.pane(u,y+1.13+rise*j,1.91,1.82,.062,5,white)
      }
    }
  }
  return true
}}

// The straight entrance wall addresses Avtozavodska. The facets turning
// north carry the glazed return, while the back of the hall stays blind.
const real:BuildingHooks={facade(c){
  const {building,bottom,y,top,lod,elevation,b}=c
  if(building.p.length!==12)return false
  for(const i of building.p.keys()){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0xd8d7ce,b.brick)
    f.panel(m,bottom,w,y+.37-bottom,.025,0x767775)
    f.box(m,top-.28,w+.28,.34,.62,.72,0x364e70,true)
    if(i===5){
      const h=elevation(f.x+m*f.u,f.z+m*f.v)
      f.panel(m,top-3.87,w,3.54,.054,0x2f3132)
      for(const s of [-1,1]){
        f.box(m+s*2.76,y,1.17,top-y-3.66,.18,.25,white,true)
        f.box(m+s*(m-.79),y,1.46,top-y-2.06,.21,.33,white,true)
      }
      halfDisc(f,m,top-3.72,3.35,.18,white,lod?10:20,2.17)
      f.panel(m,h,4.38,3.38,.059,glass)
      doorway(f,m,h,lod)
      f.box(m,y+3.36,w-.43,.81,.36,.4,0xa43536,true)
      f.box(m,top-.3,w+.6,.31,1.5,1.6,0x22354e,true)
    }
    if(i<2||i>5)continue
    const n=Math.round(w/1.46),pitch=w/n
    for(let k=0;k<n;k++){
      const x=pitch*(k+.5)
      if(i===5&&(Math.abs(x-m)<3.35||x<1.38||x>w-1.38))continue
      for(let j=0;j<(i===5?2:3);j++){
        const v=y+1.54+2.74*j
        f.pane(x,v,pitch-.08,j?2.11:1.51,.079,5+k%3,0x8596a6)
        if(lod<2)f.panel(x,v+1.13,pitch,.057,.109,white)
      }
    }
  }
  return true
}}

// The east elevation faces the road. Three narrow lights above the
// banded base are visible at the southern return of the blue roof.
const blueRoof:BuildingHooks={shell(c){
  const {building:{p},top,bottom,b}=c
  if(p.length!==8)return false
  const eave=top-2.5,cream=0xd6cdb3,blue=0x355998
  for(let i=0;i<p.length;i++){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,eave-bottom,0,cream,b.paint)
    for(const h of [1,2.3,3.6])f.panel(m,eave-13+h,w,.29,.02,0xb79578)
    if(i===0||i===4){
      f.poly([0,eave,0],[w,eave,0],[m,top,0],[m,top,0],cream)
      if(i===4)for(const x of [m-.55,m+.55])f.pane(x,eave-1.76,.74,1.24,.04,5,glass)
      continue
    }
    f.panel(m,eave-.33,w,.33,.03,blue)
    // Split the ridge at the same stations as the side wall vertices.
    const ridge=(j:number):Vertex=>{
      const t=i<4?(p[j][1]-p[1][1])/(p[4][1]-p[1][1]):(p[j][1]-p[0][1])/(p[5][1]-p[0][1])
      const x=((p[0][0]+p[1][0])*(1-t)+(p[4][0]+p[5][0])*t)/2-f.x
      const z=((p[0][1]+p[1][1])*(1-t)+(p[4][1]+p[5][1])*t)/2-f.z
      return [x*f.u+z*f.v,top,z*f.u-x*f.v]
    }
    f.poly([0,eave,0],[w,eave,0],ridge(i),ridge((i+1)%8),blue)
    if(i===3)for(let k=0;k<3;k++)f.pane(1.1,eave-8.3+k*3.2,.48,1.14,.04,5,glass)
    if(i<4){
      const start=i===3?7:0,n=Math.round((w-start)/3)
      for(let k=0;k<n;k++)for(let j=0;j<2;j++)
        f.pane(start+(k+.5)*(w-start)/n,eave-5.8+j*3.25,1.43,1.5,.03,5,glass)
    }
  }
  return true
}}

const schoolAnnex:BuildingHooks={facade(c){
  const {building:{p},bottom,top,b}=c
  if(p.length!==4)return false
  for(let i=0;i<4;i++){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0xdbd2bd,b.paint)
    f.panel(m,top-.2,w,.2,.04,slate)
    if(i!==2)continue
    for(const x of [.13,.46])f.pane(x*w,top-2.72,1.83,1.68,.04,5,glass)
    f.panel(.29*w,top-4.2,1.16,2.53,.04,0x544639)
  }
  return true
}}

// Plain pale walls and a dark blue fascia. No legible sign in either view.
const forecourt:BuildingHooks={shell(c){
  const {building:{p},bottom,top,b,ring,cap,y}=c
  if(p.length!==4)return false
  const low=y+3.25,blue=0x344e6a
  cap(b,ring,low,slate)
  for(let i=0;i<4;i++){
    const f=wall(c,i),w=f.length,m=w/2
    f.panel(m,bottom,w,low-bottom,0,0xc7ccca,b.paint)
    f.panel(m,low-.19,w,.19,.03,slate)
    if(i===0)for(const x of [m-1,m+1])f.pane(x,y+.98,1.38,1.52,.05,5,glass)
    if(i!==1)continue
    const [offset,d,width,depth]=canopyPost
    f.box(m+offset,bottom,width,top-bottom-.34,d+depth/2,depth,blue,true)
    f.box(m,low,w,top-low-.34,0,.48,0xb5bbc0,true)
    f.box(m-2.2,top-.35,w+4.4,.35,5.84,6.36,blue,true)
  }
  return true
}}

export const place:Place={name:'pisky',buildings:[
  [canopyId,forecourt],[476610909,blueRoof],[112565560,schoolAnnex],
  [1586481,classrooms],[112579543,classrooms],[372857613,real],
  [112619600,corner],[113385785,amstor],[112678890,gymnasium],[385354803,tower],
  ...rows.map(r=>[r.id,pavilion(r.roof)] as const)
]}

import {markDoor} from './doorways.ts'
import {damYardsSideCanopy,damYardsSideStair,damYardsStair,damYardsWing,damYardsWings} from './damYardsPlan.ts'
import {riser,tread} from './entrances.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'

export const damYardsWall=(id:number,edge:number)=>id===damYardsWing&&edge>=6&&edge<=9

// The weathered base follows the ground around the recess. Keep its trim
// behind the existing doors and window reveals, including on the slope.
export function damYardsPlinth(f:Face,elevation:Elevation){
  const grade=(u:number)=>elevation(f.x+f.u*u,f.z+f.v*u)
  const n=Math.ceil(f.length/2)
  for(let i=0;i<n;i++){
    const a=i*f.length/n,b=(i+1)*f.length/n,h=grade(a),k=grade(b)
    f.poly([a,h-.32,.051],[b,k-.32,.051],[b,k+1.04,.051],[a,h+1.04,.051],0x966c63)
    f.poly([a,h+1.02,.095],[b,k+1.02,.095],[b,k+1.14,.095],[a,h+1.14,.095],0xb59a87)
    f.poly([a,h+1.14,.095],[b,k+1.14,.095],[b,k+1.14,.02],[a,h+1.14,.02],0xc1a899)
  }
}

// The stepped course and mid-storey belt wrap the photographed returns.
// The shallow dentils survive distance paging as a continuous inset band.
export function damYardsCourtyardTrim(f:Face,y:number,rise:number,top:number,lod:number){
  const w=f.length,ledge=y+2.16*rise
  f.box(w/2,ledge,w,.15,.075,.13,0x8d7866)
  f.box(w/2,ledge+.15,w,.075,.13,.18,0xa18c76)
  f.box(w/2,top-.84,w,.18,.075,.12,0xbba38a)
  f.box(w/2,top-.66,w,.25,.109,.16,0x786453)
  f.box(w/2,top-.41,w,.17,.23,.29,0xb29a7f)
  f.box(w/2,top-.24,w,.08,.26,.31,0x6c705d)
  if(lod<2){
    const count=Math.ceil(w/.37)
    for(let i=0;i<count;i++)f.box(w*(i+.5)/count,top-.646,.177,.222,.137,.064,0xc4ab90)
  }
}

function annex(f:Face,a:number,b:number,depth:number,y:number,elevation:Elevation,lod:number,besideSecondDoor:boolean){
  const grade=(u:number,d:number)=>elevation(f.x+u*f.u-d*f.v,f.z+u*f.v+d*f.u)
  const base=Math.min(grade(a,depth),grade(b,depth),grade((a+b)/2,depth))-.19
  const lip=depth+.16,inner=y+.27
  const endY=inner+(y-inner)*depth/lip,wall=0xaca08a
  f.box((a+b)/2,base,b-a,endY-base,depth,depth+.04,wall)
  f.box((a+b)/2,base,b-a+.02,.52,depth+.033,.045,0x8e7971)
  f.poly([a,endY,depth],[a,endY,.04],[a,inner,.04],[a,endY,depth],wall,.83)
  f.poly([b,endY,.04],[b,endY,depth],[b,endY,depth],[b,inner,.04],wall,.83)
  if(besideSecondDoor){
    // The short annex between the two porches has a boarded window and
    // a sheet door. Both are visible in the 1:12 close view.
    const door=b-.66,opening=a+(b-a)*.40
    const sill=grade(opening,depth)+.79
    f.panel(door,grade(door,depth)+.05,1.02,1.81,depth+.051,0xc2bca8)
    f.panel(opening,sill,1.16,1.09,depth+.055,0x948675)
    if(lod===0)for(let i=0;i<7;i++)f.panel(opening+(i-3)*.151,sill+.023,.013,1.04,depth+.064,0x756c60)
  }
  const nOpenings=besideSecondDoor?0:Math.max(1,Math.floor((b-a)/2.35))
  for(let i=0;i<nOpenings;i++){
    const u=a+(i+.56)*(b-a)/nOpenings,h=grade(u,depth)+1.32
    const width=i%2?.61:.76
    f.panel(u,h-.066,width+.12,.58,depth+.009,0x736857)
    f.pane(u,h,width,.45,depth+.015,5,0x655e52)
    f.box(u,h-.073,width+.17,.061,depth+.095,.092,0xa79b84)
  }
  f.poly([a,y,lip],[b,y,lip],[b,inner,.04],[a,inner,.04],0x7a5043)
  f.poly([a,y-.07,lip],[b,y-.07,lip],[b,y+.02,lip],[a,y+.02,lip],0x61473c)
  f.poly([a,inner-.035,.04],[b,inner-.035,.04],[b,y-.035,lip],[a,y-.035,lip],0x68584b)
  if(lod!==0)return
  const n=Math.ceil((b-a)/.47)
  for(let i=0;i<=n;i++){
    const u=a+(b-a)*i/n
    f.poly([u,y+.006,lip],[u+.019,y+.006,lip],[u+.019,inner+.006,.042],[u,inner+.006,.042],0x916051)
  }
}

// The 2014 and 2021 views agree on a projecting arched portal. Keep the
// game entrance axis and threshold, and fit the low treads within its apron.
export function damYardsPorch(f:Face,u:number,grade:number,elevation:Elevation,lod:number){
  const stair=damYardsStair(f.length)
  const ground=grade+stair.rise
  // Use the same profile as Approach.ground so each visible tread supports a walker.
  for(let i=0;i<=stair.count;i++){
    const depth=stair.landing+i*tread
    f.box(u,grade-.32,stair.width+.14*i,ground-i*riser-grade+.32,depth,depth+.025,i%2?0xa39888:0x91877a)
  }
  markDoor(f,'stair',u,ground+.14)
  f.box(u,ground+.13,2.55,2.24,.23,.26,0x8a6458)
  f.pane(u,ground+.14,1.61,2.23,.257,13,0xb68e84)
  f.box(u,ground+2.42,2.66,.15,.39,.43,0x98766a)
  f.box(u,ground+2.57,2.71,.091,.43,.45,0xc2ac98)
  const spring=ground+2.73
  f.box(u,spring-.072,2.67,1.063,.235,.26,0x997467)
  f.box(u,spring+.99,2.82,.104,.33,.36,0xb49b87)
  const at=(i:number,rx:number,ry:number,d:number):Vertex=>{
    const a=Math.PI*i/12
    return [u+rx*Math.cos(a),spring+ry*Math.sin(a),d]
  }
  for(let i=0;i<12;i++){
    const ring=(rx:number,ry:number,x:number,y:number,d:number,ink:number)=>
      f.poly(at(i,rx,ry,d),at(i+1,rx,ry,d),at(i+1,x,y,d),at(i,x,y,d),ink)
    f.poly([u,spring,.274],at(i,.82,.58,.274),at(i+1,.82,.58,.274),[u,spring,.274],0x48443c)
    ring(1.3,.93,.84,.6,.294,0xa16f61)
    ring(1.2,.86,1.08,.76,.339,0xcfb9a4)
    ring(.91,.65,.82,.58,.327,0xbea28e)
    if(lod===0&&i>0&&i%2===0){
      const [x,y]=at(i,.811,.568,.307)
      f.poly([u-.014,spring,.307],[u+.014,spring,.307],[x+.014,y,.307],[x-.014,y,.307],0x8a8072)
    }
  }
  for(const side of [-1,1]){
    f.box(u+side*1.10,ground+.13,.24,2.50,.31,.29,0xab8170)
    f.box(u+side*.91,ground+.13,.075,2.51,.35,.09,0xcdb6a1)
  }
  for(const {a,b,depth} of damYardsWings(f.length,u))annex(f,a,b,depth,grade+2.47,elevation,lod,a>u)
}


// The report shows two separate covers: a small curved hood fixed to the
// wall and a longer sheet canopy on posts alongside the steps.
export function damYardsSidePorch(f:Face,u:number,grade:number,elevation:Elevation,lod:number){
  const {width,landing,count,rise}=damYardsSideStair(f.length)
  const floor=grade+rise
  markDoor(f,'stair',u,floor)
  for(let i=0;i<=count;i++){
    const depth=landing+i*tread
    f.box(u,grade-.24,width+.14*i,floor-i*riser-grade+.24,depth,depth+.025,0x93887a)
  }
  f.box(u,floor,1.96,2.25,.118,.14,0xb3a68a)
  f.box(u,floor+.055,1.69,2.08,.153,.087,0x777f80)
  f.box(u+.03,floor+.072,.035,2.03,.161,.035,0x55595b)
  if(lod===0)f.box(u+.086,floor+1.03,.095,.041,.21,.053,0x4e5352)
  const hood=(i:number,d:number):Vertex=>{
    const k=i/10*2-1
    return [u+k*1.24,floor+2.26+.36*Math.sqrt(1-k*k)-d*.13,d]
  }
  for(let i=0;i<10;i++){
    f.poly(hood(i,.15),hood(i,1.05),hood(i+1,1.05),hood(i+1,.15),0x6f706a)
    f.poly(hood(i+1,.15),hood(i+1,1.05),hood(i,1.05),hood(i,.15),0x65645e)
  }
  const {posts,depth,foot}=damYardsSideCanopy
  const [left,right]=posts.map(p=>u+p),outer=depth+.19
  const roof=floor+2.92,inner=roof+.11
  for(const x of [left,right]){
    const base=elevation(f.x+f.u*x-f.v*depth,f.z+f.v*x+f.u*depth)-.03
    f.box(x,base,foot,.49,depth+foot/2,foot,0xae9c7c)
    f.box(x,base+.48,.079,roof-base-.45,depth+.041,.082,0x634e42)
  }
  for(const x of [left,right])f.box(x,roof-.059,.082,.088,outer,outer-.14,0x745b45)
  f.poly([left-.15,roof,outer],[right+.15,roof,outer],[right+.15,inner,.14],[left-.15,inner,.14],0x999283)
  f.poly([left-.15,inner-.045,.14],[right+.15,inner-.045,.14],[right+.15,roof-.045,outer],[left-.15,roof-.045,outer],0xad9d83)
  f.box((left+right)/2,roof-.064,right-left+.29,.092,outer+.035,.071,0x76685a)
  if(lod<2){
    for(let i=1;i<6;i++){
      const x=left+(right-left)*i/6
      f.box(x,roof-.071,.054,.079,outer-.12,outer-.22,0x786350)
    }
  }
}

export function damYardsMainPorch(f:Face,u:number,grade:number,lod:number){
  const pier=0xa58d75,sill=grade+.06,spring=sill+2.20
  markDoor(f,'stair',u,sill)
  f.box(u,sill,2.32,2.27,.193,.21,pier)
  f.pane(u,sill+.046,1.55,2.15,.228,12,0x867965)
  f.box(u,spring+.64,2.46,.135,.31,.34,0x9c8672)
  const span=lod===2?6:12
  const at=(i:number,rx:number,ry:number,d:number):Vertex=>{
    const a=Math.PI*i/span
    return [u+rx*Math.cos(a),spring+ry*Math.sin(a),d]
  }
  for(let i=0;i<span;i++){
    f.poly([u,spring,.222],at(i,.78,.54,.222),at(i+1,.78,.54,.222),[u,spring,.222],0x645e53)
    f.poly(at(i,1.12,.73,.278),at(i+1,1.12,.73,.278),at(i+1,.78,.54,.278),at(i,.78,.54,.278),pier)
  }
}

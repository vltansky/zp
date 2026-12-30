import {markDoor} from './doorways.ts'
import {fixture} from './porchLights.ts'
import {slabPercents} from './courtPlan.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

type Detail=0|1|2

// The atlas normally maps a whole window to one quad. Crop the uninterrupted
// left light of a casement so six panes do not each acquire another transom.
function light(f:Face,x:number,y:number,w:number,h:number,d:number,index:number,tint:number,frosted=false){
  const glass=f.batches.glass
  const u=(index%4+.087)/4,v=1-((index>>2)+.916)/4
  const top=v+.183,shade=.79
  // The listing's stairwell glass is translucent. Soft uneven light replaces
  // the stronger sky reflection of the adjacent clear casements.
  if(frosted){
    const pane=f.batches.paint
    for(const [i,[s,t]] of [[-.5,0],[.5,0],[.5,1],[-.5,1]].entries()){
      const u=x+s*w,v=y+t*h
      f.vertex(pane,[u,v,d],tint,u*.32,v*.32,i<2?.69:.98)
    }
    pane.quad()
    return
  }
  f.vertex(glass,[x-w/2,y,d],tint,u,v,shade)
  f.vertex(glass,[x+w/2,y,d],tint,u+.091,v,shade)
  f.vertex(glass,[x+w/2,y+h,d],tint,u+.091,top,1)
  f.vertex(glass,[x-w/2,y+h,d],tint,u,top,1)
  glass.quad()
}

function landing(f:Face,x:number,y:number,lod:Detail,phase:number,floor:number){
  const frame=0x594236,w=1.93,h=2.268
  f.panel(x,y-.047,w+.18,h+.165,.033,0x463d34)
  f.panel(x,y,w,h,.048,frame)
  // The bottom flight is smokier than the sky-facing upper lights.
  const tint=[0x999580,0xa2a398,0xadb4b3,0xb3c3ca][floor]
  for(let col=0;col<2;col++)for(let row=0;row<3;row++){
    light(f,x+(col-.5)*.928,y+.057+row*.737,.879,.675,.059,2,tint,true)
  }
  if(lod!==0)return
  for(const side of [-1,1])f.box(x+side*.986,y-.017,.061,h+.037,.112,.095,0x877967)
  f.box(x,y+h+.012,w+.354,.135,.114,.108,0xb6ad9a)
  f.box(x,y-.049,w+.132,.053,.164,.175,0x716454)
  f.box(x,y+.022,.045,h-.034,.084,.039,frame)
  for(const j of [1,2])f.box(x,y+.007+j*.737,w,.056,.098,.043,0x604638)
  f.patina(x,y-.724,2.11,.703,.029,phase%3)
}

function entrance(f:Face,x:number,grade:number,lod:Detail,i:number){
  const frame=0x50372e
  markDoor(f,'stair',x,grade)
  f.box(x,grade-.085,2.068,2.652,.089,.085,0x3a3029)
  f.panel(x,grade,1.937,2.492,.1,frame)
  for(let k=0;k<3;k++)light(f,x+(k-1)*.613,grade+1.918,.549,.543,.112,2,0x918381)
  f.box(x,grade+2.588,2.941,.136,1.087,1.105,0x726155,true)
  if(lod!==0)return
  const steel=f.batches.steel
  f.panel(x,grade+.018,1.883,1.834,.115,i===2?0x664d40:0x593e34,steel,1.47,.58)
  f.box(x,grade+1.862,1.956,.065,.143,.074,frame)
  f.box(x+.127,grade+.02,.021,1.854,.15,.037,0x362926)
  f.box(x+.039,grade+.814,.046,.293,.201,.068,0xa29283,true)
  f.box(x+.259,grade+.936,.095,.188,.182,.045,0x302e2b)
  f.box(x,grade-.117,2.167,.166,.247,.241,0x887669)
  f.box(x,grade+2.709,3.021,.056,1.139,1.151,0x614233,true)
  // Small rusty flakes and rain streaks collect below the projecting canopy.
  // Break their spacing while keeping all marks on its front fascia.
  for(let j=0;j<17;j++){
    const u=x+(j-8)*.172
    const width=.044+.081*Math.sin(j*1.937+i)**2
    f.panel(u,grade+2.605+.046*Math.sin(j*2.43)**2,width,.061,1.094,
      j%3===0?0x746450:0x8c654e,steel,.33)
  }
  f.panel(x,grade+2.609,2.929,.117,1.091,0x976346,steel,.62)
  for(const side of [-1,1]){
    f.box(x+side*1.031,grade-.059,.083,2.63,.155,.161,0x847361)
    f.box(x+side*1.269,grade+2.516,.065,.085,.964,.986,0x644638,true)
    f.patina(x+side*1.273,grade+.199,.606,2.389,.052,(i+1)%3)
  }
  for(let j=0;j<9;j++){
    const width=.19+.026*((j*3+i)%7)
    f.panel(x-1.091-width/2,grade+.672+j*.113,width,.096,.056,
      j%3===0?0xbeb8a6:0xf3f0df,f.batches.brick,2.59)
  }
  // The small shade is circular in the listing. It sits beside the left jamb.
  const cx=x-1.286,cy=grade+2.189
  f.batches.plain.porches.push(fixture(f,cx,cy,.152,'round'))
  f.box(cx,cy-.022,.179,.131,.157,.167,0x514c3d)
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6,b=(k+1)*Math.PI/6
    const point=(t:number):[number,number,number]=>[cx+.128*Math.cos(t),cy+.119*Math.sin(t),.161]
    f.poly(point(a),point(b),[cx,cy,.258],[cx,cy,.258],0xf4efda,.84+.12*Math.sin(a))
  }
}

// The city's 1:2000 pavement plan shows three approaches on the NW wall.
// Their centrelines estimate the doors. The photo does not identify which one.
export function slabEntries(f:Face,y:number,rise:number,height:Elevation,lod:Detail){
  if(f.length<30||f.u>=0)return []
  const entries=slabPercents.map(t=>t*f.length)
  for(const [i,x] of entries.entries()){
    entrance(f,x,height(f.x+f.u*x,f.z+f.v*x),lod,i)
    for(let floor=0;floor<4;floor++)landing(f,x,y+3.088+floor*rise,lod,i+floor,floor)
  }
  return entries
}

export function plainCasement(f:Face,x:number,y:number,w:number,h:number,key:number,lod:Detail){
  const frame=key%5===0?0x695546:key%7===2?0xb5ac93:0xebe9df
  f.panel(x,y-.062,w+.152,h+.129,.027,0x5f5145)
  f.panel(x,y,w,h,.045,frame)
  const pitch=(w-.055)/3
  for(let c=0;c<3;c++){
    const pane=[2,8,11,5][(key+(c===0&&key%4===0?1:0))%4]
    light(f,x+(c-1)*pitch,y+.057,pitch-.056,h-.111,.057,pane,key%9===7?0xddcfc2:0xf5f7ff)
  }
  if(lod!==0)return
  for(const side of [-1,1])f.box(x+side*(w/2+.034),y-.019,.063,h+.038,.114,.118,0xa69a84)
  f.box(x,y+h+.018,w+.372,.137,.109,.095,0xb6ac99)
  f.box(x,y-.069,w+.219,.068,.18,.176,0xb6afa2)
  // Keep runoff on the brick. A dark plinth would expose the bounds of the decal.
  f.patina(x,y-.421,w+.21,.352,.032,key%3)
}

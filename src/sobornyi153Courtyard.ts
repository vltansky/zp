import {apartmentBalcony} from './balcony.ts'
import {downspout} from './downspout.ts'
import {floorAboveStairToe,riser,tread,type Staircase} from './entrances.ts'
import {pediment} from './facades.ts'
import type {Face} from './masonry.ts'
import {sobornyi153Cheek,sobornyi153Entries} from './quarter21.ts'
import type {Elevation} from './types.ts'

type Lod=0|1|2
const brick=0xb09a83,stone=0xa38472,step=0xa39383,cap=0xb9ab94,dark=0x553e38
const sash={enclosed:true,skirt:0xd4c7b8,frame:0xdfd6c7}
const oak={enclosed:true,skirt:0x8f613e,frame:0x78533d}

function porch(f:Face,entry:Staircase,grade:Elevation,lod:Lod,west:boolean){
  const {center,width,landing,count}=entry,x=f.length*center
  const x0=f.x+f.u*x,z0=f.z+f.v*x
  const y=floorAboveStairToe(x0,z0,f.u,f.v,grade,entry),base=Math.min(grade(x0,z0),y-count*riser)-.26
  const depth=landing+count*tread,cheek=sobornyi153Cheek
  for(let i=count;i>=0;i--){
    const h=y-i*riser,d=landing+i*tread
    f.box(x,base,width,h-base,d,d+.032,step)
    if(lod<2)f.box(x,h-.048,width+.036,.048,d+.019,.084,cap)
  }
  for(const side of [-1,1]){
    const u=x+side*(width+cheek)*.5,lip=y+(west?.68:.29)
    f.box(u,base,cheek,lip-base,depth,depth+.028,0x866256)
    f.box(u,lip-.094,cheek+.09,.094,depth+.066,depth+.11,cap)
    for(let i=0;west&&i<5;i++)f.box(u,base+i*.32,cheek+.011,.022,depth+.014,.034,dark)
  }
  const head=y+(west?3.04:2.50)
  const outer=width+(west?.53:.74)
  f.box(x,y-.04,outer,head-y+.07,.182,.21,stone)
  f.box(x,y+.035,1.27,head-y-.27,.206,.076,dark)
  f.pane(x,head-.80,1.12,.51,.225,13,0xb0a496)
  f.box(x,head-.033,outer+.13,.16,.47,.54,cap)
  pediment(f,x,head+.106,outer+.15,west?.39:.61,.314,stone)
  for(const side of [-1,1]){
    const u=x+side*(outer*.5-.14)
    f.box(u,y,.265,head-y,.263,.271,cap)
    if(lod<2)for(let i=1;i<7;i++)f.box(u,y+i*(head-y)/7,.308,.044,.285,.15,stone)
  }
  if(lod===0){
    f.box(x,y+.057,.032,head-y-.32,.246,.034,0x918278)
    f.box(x+.17,y+.97,.059,.18,.265,.087,cap)
  }
  if(west){
    const next=head+1.12
    f.box(x,head+.45,2.72,1.81,.227,.24,stone)
    f.pane(x,next-.25,1.23,1.29,.251,5)
    f.box(x,next-.37,1.62,.10,.318,.36,cap)
  }
}

// Separate measured entrance axes from estimated bays in the unphotographed
// middle stretch. Keep openings and rear balconies on every LOD.
export function sobornyi153Courtyard(f:Face,bottom:number,y:number,top:number,rise:number,height:Elevation,lod:Lod){
  const w=f.length,m=w/2,course=y+2.85
  f.panel(m,bottom,w,top-bottom,0,brick,f.batches.brick,2.56,.79)
  f.panel(m,bottom,w,course-bottom,.025,0x966f60,f.batches.brick,2.51,.71)
  f.box(m,course-.08,w,.15,.19,.22,0xac8e78)
  f.box(m,top-.305,w+.12,.22,.35,.39,0x886c56,true)
  f.box(m,top-.092,w+.19,.11,.46,.49,0xb0987e,true)
  if(lod===0)for(let x=.29;x<w-.2;x+=.48)f.box(x,top-.445,.17,.14,.297,.18,0xb49a7f)
  for(const [i,entry] of sobornyi153Entries.entries())porch(f,entry,height,lod,i===0)
  const n=Math.round(w/3.59),spacing=w/n
  for(let i=0;i<n;i++){
    const x=(i+.5)*spacing,grade=height(f.x+f.u*x,f.z+f.v*x)
    const atDoor=sobornyi153Entries.some(entry=>Math.abs(x-entry.center*w)<1.94)
    for(let row=0;row<5;row++){
      if(atDoor&&row<2)continue
      const base=row?y+row*rise+.91:Math.max(grade+.66,y+.7)
      if(row>0&&(i===n-4&&row<3||i===n-7||i===3&&row>1||i===6&&row===2)){
        apartmentBalcony(f,x,base-.71,2.75,rise,i*10+row,lod===0,true,i===n-4?oak:sash)
        continue
      }
      const h=row?1.72:1.17
      f.panel(x,base-.104,1.52,h+.192,.048,0x887463)
      f.roomWindow(x,base,1.33,h,.078,(i+row*5)%12)
      if(lod<2)f.box(x,base-.116,1.59,.104,.156,.187,cap)
      if(lod===0&&!row)for(let bar=-3;bar<=3;bar++)f.box(x+.17*bar,base,.019,h,.106,.022,dark)
    }
  }
  if(lod<2)for(const t of [.093,.46,.758,.931])downspout(f,w*t,top-.33,height,'brown',lod===0)
}

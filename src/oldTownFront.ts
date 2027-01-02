// Street and yard walls of the houses marked by oldTown.ts.
import {clearThreshold,facadeEntry} from './stairBays.ts'
import {displayGlass} from './shopGlass.ts'
import {downspout} from './downspout.ts'
import {hash} from './buildingStyle.ts'
import {markDoor} from './doorways.ts'
import {opening,strip} from './fittings.ts'
import {pediment} from './facades.ts'
import type {Face} from './masonry.ts'
import type {OldTown} from './oldTown.ts'
import type {Elevation,Point} from './types.ts'

const limestone=0xf0e6d2,whitewash=0xf4f1e8,clay=0x8f5642
const leaves=[0x5c3a26,0x4b2f22,0x3f4a3a,0x6b3f2c]
const frames=[0x4b3a30,0x2f3b36,0x5d2f2a,0x3a3f45]
const pitch=2.55,sash=1.12

type Span={center:number;width:number}
export interface OldTownWall {
  id:number
  house:OldTown
  edge:number
  ring:readonly Point[]
  y:number
  top:number
  walkBays:number
  /** Doors already placed by the survey, in metres along the wall. */
  mapped:number[]|undefined
  /** Shops already drawn on this wall. */
  shops:readonly Span[]
  elevation:Elevation
  blocked?:(x:number,z:number,r:number)=>boolean
  wet?:(x:number,z:number)=>boolean
  lod:0|1|2
}

/** Bays of one wall. The distant window grid uses the same count. */
export const oldTownBays=(width:number)=>Math.max(1,Math.floor((width-.5)/pitch))

function cornice(f:Face,top:number,w:number,trim:number,brick:boolean,near:boolean){
  f.box(w/2,top-.3,w+.1,.3,.44,.47,trim)
  f.box(w/2,top-.47,w,.17,.27,.29,trim)
  f.box(w/2,top-1.02,w,.12,.1,.12,trim)
  if(!near)return
  // Brick corbels are tighter and hang lower than stucco dentils.
  const [step,size,drop]=brick?[.52,.24,.3]:[.62,.17,.18]
  const n=Math.floor((w-.3)/step)
  for(let i=0;i<=n;i++)f.box(w/2+(i-n/2)*step,top-.47-drop,size,drop,.21,.23,trim)
}

// A tall casement under a fixed light, in place of the post-war sash.
function glazing(f:Face,x:number,y:number,h:number,wood:number){
  f.box(x,y+h*.7,sash,.085,.072,.03,wood)
  f.box(x,y,.075,h,.066,.024,wood)
  for(const s of [-1,1])f.box(x+s*(sash/2-.03),y,.07,h,.066,.024,wood)
}

function surround(f:Face,x:number,y:number,h:number,trim:number,kind:number,main:boolean,near:boolean){
  const half=sash/2+.09
  f.box(x,y-.2,sash+.5,.14,.2,.22,trim)
  if(!near){
    f.box(x,y+h+.08,sash+.46,.2,.17,.19,trim)
    return
  }
  for(const s of [-1,1]){
    f.box(x+s*half,y-.06,.17,h+.14,.11,.13,trim)
    f.box(x+s*.42,y-.42,.14,.22,.15,.17,trim)
  }
  f.box(x,y+h+.08,sash+.36,.15,.12,.14,trim)
  if(!main||kind===3){
    f.box(x,y+h+.08,.24,.3,.17,.19,trim)
    return
  }
  f.box(x,y+h+.34,sash+.62,.13,.25,.27,trim)
  const base=y+h+.47,side=sash/2+.31
  if(kind===0){
    for(const s of [-1,1])strip(f,x+s*side,base+.03,x,base+.44,.25,.13,trim)
  }else if(kind===1){
    const n=6
    for(let i=0;i<n;i++){
      const a=Math.PI*(i/n-.5),b=Math.PI*((i+1)/n-.5)
      strip(f,x+side*Math.sin(a),base+.34*Math.cos(a),x+side*Math.sin(b),base+.34*Math.cos(b),.25,.13,trim)
    }
  }
}

function door(f:Face,x:number,foot:number,head:number,seed:number,trim:number,near:boolean){
  const w=1.5,h=head-foot,leaf=leaves[seed%leaves.length],light=.55
  f.panel(x,foot,w,h,.05,leaf)
  f.pane(x,head-light,w-.16,light-.1,.07,seed%12)
  f.box(x,foot-.02,w+.3,.14,.34,.36,0x8d897f)
  for(const s of [-1,1])f.box(x+s*(w/2+.1),foot,.2,h+.06,.14,.16,trim)
  f.box(x,head+.06,w+.62,.17,.3,.32,trim)
  if(near){
    f.box(x,foot+.12,.07,h-light-.12,.1,.06,leaf)
    for(const s of [-1,1])for(const [at,tall] of [[.3,.75],[1.25,h-light-1.45]]){
      if(tall>.2)f.box(x+s*.38,foot+at,.48,tall,.075,.03,leaf)
    }
    f.box(x+.12,foot+1.02,.05,.2,.14,.06,0xb79a55)
  }
  markDoor(f,'door',x,foot)
}

// Plain glazing on a stall riser. It carries no sign: the map names no tenant here.
function display(f:Face,x:number,foot:number,head:number,w:number,seed:number,trim:number,near:boolean){
  const wood=frames[seed%frames.length],sill=foot+.55,h=head-sill
  f.box(x,foot,w+.16,.55,.13,.15,wood)
  displayGlass(f,x,sill,w,h,seed%12,undefined,false,.1)
  for(const s of [-1,1])f.box(x+s*(w/2+.05),sill,.11,h,.16,.18,wood)
  f.box(x,head,w+.24,.16,.2,.22,trim)
  if(near)f.box(x,sill+h*.72,w,.07,.14,.05,wood)
}

export function oldTownFront(f:Face,wall:OldTownWall){
  const {id,house,edge,ring,y,top,elevation,lod,shops}=wall,w=f.length,near=lod===0
  const {storeys,rise}=house,brick=house.form==='brick',seed=Math.floor(hash(id+37)*997)
  const facing=house.street.includes(edge)
  const at=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  const trim=brick?seed%3?limestone:clay:seed%2?whitewash:limestone
  const clear=(x:number,half:number)=>shops.every(s=>Math.abs(x-s.center)>s.width/2+half)
  const walk=(x:number)=>clearThreshold(f.x+x*f.u,f.z+x*f.v,f.u,f.v,wall.blocked,wall.wet)
  const doors=(wall.mapped??Array.from({length:wall.walkBays},(_,i)=>i)
    .filter(i=>facadeEntry(wall.walkBays,i,edge,ring)).map(i=>(i+.5)*w/wall.walkBays).filter(walk))
    .filter(x=>x>.9&&x<w-.9&&clear(x,.9))
  const head=y+Math.min(3.05,rise-.95)
  for(const x of doors){
    const foot=at(x)
    // A steep street can bury the whole ground storey at one end.
    if(head-foot>2)door(f,x,foot,Math.min(head,foot+3.3),seed+Math.round(x),trim,near)
  }
  const bays=oldTownBays(w),step=w/bays,h=rise*.53,kind=seed%4
  const shopfronts=facing&&!!house.trade
  for(let i=0;i<bays;i++){
    const x=(i+.5)*step
    for(let j=0;j<storeys;j++){
      const foot=y+j*rise+rise*.25
      if(j===0){
        if(!clear(x,sash/2+.1)||doors.some(d=>Math.abs(d-x)<sash/2+1))continue
        const grade=at(x)
        if(shopfronts&&storeys>1&&hash(id+i*13+edge)<.72&&head-grade>2.3){
          display(f,x,grade,y+rise*.25+h,Math.min(1.95,step-.55),seed+i,trim,near)
          continue
        }
        if(grade>foot-.3)continue
      }
      const pane=id+i*7+j*31
      if(facing){
        f.roomWindow(x,foot,sash,h,.041,pane%12,0xffffff,near)
        if(near)glazing(f,x,foot,h,(pane+seed)%5?0xe9e5da:0x6a4a38)
        surround(f,x,foot,h,trim,kind,j===(storeys>1?1:0),near)
      }else opening(f,x,foot,sash-.1,h*.9,pane,near,'inset')
    }
  }
  if(!facing){
    if(near)f.box(w/2,top-.42,w,.16,.16,.18,trim)
    return
  }
  cornice(f,top,w,trim,brick,near)
  if(storeys>1){
    // Shop fascias end below the string course.
    f.box(w/2,y+rise-.06,w,.2,.16,.18,trim)
    if(near&&storeys>2)f.box(w/2,y+2*rise-.02,w,.11,.1,.12,trim)
  }
  if(w<4.5)return
  const edges=[.27,w-.27]
  if(!brick&&kind%2===0&&near){
    for(const x of edges)for(let v=y+.1,i=0;v<top-1.3;v+=.5,i++)f.box(x,v,i%2?.4:.54,.44,.07,.09,trim)
  }else for(const x of edges)f.box(x,y+.02,.42,top-1.04-y,.09,.11,trim)
  if(near&&!brick&&!shops.length){
    for(let v=y+.55;v<y+rise-.3;v+=.48)f.panel(w/2,v,w-.6,.035,.008,house.colour,undefined,3,.55)
  }
  // A short attic over the axis, as on most larger houses of the time.
  if(w>13&&seed%3!==0){
    const span=Math.min(5.2,w*.3)
    f.box(w/2,top,span,.62,.3,.42,house.colour)
    f.box(w/2,top+.62,span+.24,.13,.38,.56,trim)
    if(seed%2)pediment(f,w/2,top+.75,span,.85,.16,trim)
  }
  if(lod<2)downspout(f,w-.62,top-.3,elevation,'zinc',near)
}

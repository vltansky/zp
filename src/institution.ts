import {flyFlag,stateFlag} from './flagCloth.ts'
import {universityDoors,universityTrim} from './edu/universityDoors.ts'
import {sonechkoEntrance} from './sonechko.ts'
import {sonechkoCampus} from './sonechkoPlan.ts'
import {gorobchikEntrance} from './gorobchik.ts'
import {gorobchikCampus} from './gorobchikPlan.ts'
import type {Face} from './masonry.ts'
import {plaque,fascia,type Institution} from './institutionPlan.ts'
import type {Elevation} from './types.ts'

// The entrance of a typical public building, generalised from Gymnasium №50
// (gymnasium.ts): a projecting risalit with a raised parapet, a glazed stair
// hall over the doors, a concrete canopy on piers (columns at palaces of
// culture and institutes), steps, the name in metal letters on the parapet
// and the blue-and-gold board beside the door. Proportions are typical, not
// measured for any one address.
type Lod=0|1|2
const trim=0xefe9dc,plinth=0x6e6a64,canopy=0xd9d5cb,frame=0xf2f1ec,stone=0xa39b90
const letters:Record<Institution['kind'],number>={school:0x1f3f78,kindergarten:0x2a6a8c,hospital:0x1f4f8a,clinic:0x1f4f8a,
  university:0x3a3430,college:0x1f3f78,culture:0x8a6a2e,library:0x3a3430,civic:0x3a3430}
const flags=new Set<Institution['kind']>(['school','university','college','civic'])

function block(f:Face,x:number,y:number,w:number,h:number,out:number,col:number){
  const l=x-w/2,r=x+w/2,t=y+h
  f.panel(x,y,w,h,out,col,f.batches.stucco,3,.95)
  f.poly([r,y,out],[r,y,0],[r,t,0],[r,t,out],col,.82)
  f.poly([l,y,0],[l,y,out],[l,t,out],[l,t,0],col,.82)
  f.poly([l,t,out],[r,t,out],[r,t,0],[l,t,0],col)
}

// Returns the span of the wall the risalit covers; the generic window grid skips it.
export function institutionFront(f:Face,i:Institution,y:number,rise:number,levels:number,top:number,bottom:number,elevation:Elevation,lod:Lod,id?:number){
  const front=i.front!,x=front.at,w=front.width,out=front.out
  if(i.campus?.id===gorobchikCampus)return gorobchikEntrance(f,x,elevation(...front.door),top,lod)
  if(i.campus?.id===sonechkoCampus)return sonechkoEntrance(f,x,y,top,lod)
  const crown=top+.7,columns=i.kind==='culture'||i.kind==='university',cw=Math.min(w-.4,columns?w-1:6)
  block(f,x,bottom,w,crown-bottom,out,trim)
  f.box(x,bottom,w+.1,y+.45-bottom,out+.05,out+.05,plinth)
  f.box(x,crown-.12,w+.2,.16,out+.12,out+.2,0xdcd5c6,true)
  // A tall glazed stair hall over the doors, one transom per landing.
  const hall=Math.min(2.4,w*.36),from=y+rise+.55
  if(levels>1){
    f.roomWindow(x,from,hall,top-from-.9,out+.03,7,0xd3dadb)
    if(lod<2)for(let j=1;j<levels;j++)f.box(x,y+j*rise+rise*.33-.06,hall+.08,.1,out+.07,.06,frame)
  }
  for(const k of [-1,1])for(let j=0;j<levels;j++){
    const wx=x+k*(w*.5-Math.max(.9,w*.16))
    // Ground-floor lights would sit behind the canopy piers.
    if(Math.abs(wx-x)<hall/2+1||j===0&&Math.abs(wx-x)<cw/2+.8)continue
    f.roomWindow(wx,y+j*rise+rise*.33,1.3,rise*.5,out+.03,(j*3+k+5)%12,0xdfe3e2)
    if(lod===0)f.box(wx,y+j*rise+rise*.33-.07,1.5,.08,out+.15,.14,trim)
  }
  // Steps rise from the local grade to a landing under the canopy.
  const u=f.x+f.u*x,v=f.z+f.v*x
  const grade=elevation(u-f.v*(out+3),v+f.u*(out+3)),sill=Math.max(y+.45,grade+.3)
  const deep=2.4
  f.box(x,grade-.4,cw+.4,sill-grade+.4,out+deep,deep,stone)
  const n=Math.min(6,Math.ceil((sill-grade)/.16))
  for(let k=1;k<n;k++)f.box(x,grade-.4,cw+.4,(sill-grade)*k/n+.4,out+deep+.32*(n-k),.32,stone)
  // Glazed double door with a transom.
  f.pane(x,sill,1.7,2.25,out+.03,4,0xd9e1e4)
  f.pane(x,sill+2.33,1.7,.55,out+.03,6,0xd2dadd)
  if(lod<2)for(const [dx,dy,bw,bh] of [[-.89,0,.08,2.95],[.89,0,.08,2.95],[0,0,.06,2.28],[0,2.26,1.84,.08]])f.box(x+dx,sill+dy,bw,bh,out+.06,.05,frame)
  // Flat concrete canopy on piers, or a colonnade at palaces and institutes.
  const head=sill+3.05,lip=out+deep
  f.box(x,head,cw,.3,lip,deep+.1,canopy,true)
  const posts=columns?[-.5,-.17,.17,.5]:[-.5,.5]
  for(const t of posts)f.box(x+t*(cw-.5),sill,columns?.46:.34,3.05,lip-.12,columns?.46:.34,columns?0xf1ede4:trim,true)
  const campus=id!==undefined?universityDoors.get(id):undefined
  const sixth=id===47497163
  if(sixth){
    f.box(x,head-.08,cw,.59,lip+.09,.19,0x215b72)
    for(const s of [-1,1]){
      f.box(x+s*2.72,sill,.34,2.96,lip+.07,.19,0x376e7a)
      f.box(x+s*1.09,sill,.11,2.94,out+.18,.2,0xf0efdf)
    }
    if(lod===0)for(const s of [-1,1]){
      f.box(x+s*.11,sill+.87,.035,.58,out+.15,.09,frame)
      f.box(x+s*2.17,sill+.84,.042,.067,lip,deep,0x56636a)
      f.box(x+s*2.17,sill,.04,.89,lip,.06,0x56636a)
    }
  }
  if(campus)universityTrim(f,x,out,sill,lip,cw,from,top,campus.tone,lod)
  if(lod===2)return {x,half:w/2+.2}
  // Name in metal letters on the parapet, sized to the risalit.
  const word=sixth?'МІСЬКА ЛІКАРНЯ №6':campus?.title??fascia(i),size=Math.min(.48,(w-.5)/(word.length*.56))
  f.text(word,x,top+.08,size,out+.015,letters[i.kind])
  f.text(word,x,head+.06,Math.min(sixth?.33:.18,(cw-.3)/(word.length*.56)),lip+(sixth?.11:campus?.056:.012),0xf3f1ea)
  // Board beside the door: blue field, gold rim and lettering (2015–2016 wording).
  const bx=x+1.55,by=sill+1.05
  f.box(bx,by,.84,.66,out+.035,.03,0xc9a44a)
  f.box(bx,by+.03,.78,.6,out+.05,.015,0x1d3b72)
  if(lod===0){
    const lines=plaque(i)
    lines.forEach((s,k)=>f.text(s,bx,by+.52-k*.1,Math.min(.06,.74/(s.length*.56)),out+.06,k===0||k===lines.length-1?0xe8d9a8:0xe2c46e))
  }
  if(!flags.has(i.kind))return {x,half:w/2+.2}
  // National flag on a short pole at the canopy corner.
  const px=x-cw/2+.25
  f.box(px,head+.3,.05,2.2,lip-.2,.05,0x6e6e6a)
  flyFlag(f,px,head+2.45,lip-.225,.95,.6,stateFlag,lod,{wall:true})
  return {x,half:w/2+.2}
}

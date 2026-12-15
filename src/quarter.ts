import {backCourt,schoolCorner} from './nearby.ts'
import type {Elevation} from './types.ts'
import {yellowGable} from './schoolWing.ts'
import {strip,condenser} from './fittings.ts'
import {barberLanding,lyceumSteps,riser,tread,type Staircase} from './entrances.ts'
import {hash,type Face,type Vertex} from './masonry.ts'
import type {Frontage} from './storefronts.ts'

// The district archive (heritage.zp.ua, 514/37774) records this loggia type.
// Only the repeated L footprints around the school qualify. Their finishes are estimates.
export const quarterColors = new Map<number,number>([
  [138150858,0xd9ac8e],[118587619,0xe1bf9d],[137939389,0xcda38e],
  [137939396,0xd7be9d],[137939398,0xe5c7a8],[137939400,0xd9b698],
  [137939401,0xd5ada0],[164433977,0xceaf99],[164433990,0xe6a98e]
])

type Level=0|1|2

function hip(f:Face,y:number,seed:number,lod:Level){
  const w=f.length,d=12.43,h=2.47
  const roof=hash(seed)>.45?0x786862:0x756f6b
  const a:Vertex=[-.32,y,.32],b:Vertex=[w+.32,y,.32],c:Vertex=[w+.32,y,-d-.32],e:Vertex=[-.32,y,-d-.32]
  const l:Vertex=[6,y+h,-d/2],r:Vertex=[w-6,y+h,-d/2]
  f.poly(a,b,r,l,roof)
  f.poly(b,c,r,r,roof,.75)
  f.poly(c,e,l,r,roof,.93)
  f.poly(e,a,l,l,roof,.84)
  if(lod===2)return
  for(let x=8;x<w-6;x+=12.5){
    f.box(x,y+1.05,.95,1.78,-3.5,.71,0xb49985,true)
    f.box(x,y+2.78,1.08,.13,-3.41,.88,0x5d514e,true)
  }
  for(const x of [w*.32,w*.68]){
    f.box(x,y+.63,1.69,.96,-1.58,1.9,0x80716a,true)
    f.panel(x,y+.85,1.18,.52,-1.55,0x342f2d)
    if(lod===0)for(let k=0;k<5;k++)f.panel(x,y+.89+.096*k,1.18,.029,-1.53,0x978984)
    f.poly([x-.98,y+1.61,-1.44],[x+.98,y+1.61,-1.44],[x+.98,y+1.87,-4.92],[x-.98,y+1.87,-4.92],roof,.84)
  }
}
function windowBay(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:Level){
  if(lod!==2)f.panel(x,y-.08,w+.159,h+.191,.026,0x574539)
  f.pane(x,y,w,h,.041,seed%12,hash(seed)>.75?0xe9d4c3:0xfeffff)
  if(lod===0)f.box(x,y-.085,w+.19,.081,.15,.18,0xb5a292)
}
function rail(f:Face,x:number,y:number,w:number,d:number,lod:Level,paint:number){
  const count=Math.ceil(w/.17)
  f.panel(x,y,w,.985,d-.02,0x4d433f)
  if(lod===2)return
  for(let k=0;k<=count;k++)f.panel(x-w/2+k*w/count,y,.027,1.01,d,paint)
  for(const h of [.15,.76,.985])f.panel(x,y+h,w,.037,d+.007,paint)
}
function balcony(f:Face,x:number,y:number,seed:number,lod:Level){
  const tint=hash(seed+267)<.46?0xc2a789:0xede9df
  if(lod===2){
    f.panel(x,y,2.38,1.03,.131,tint)
    return
  }
  f.box(x,y-.14,2.56,.17,1.05,1.09,0x9d8777)
  if(hash(seed)>.48){
    f.box(x,y,2.51,2.66,1.045,1.071,tint)
    f.box(x,y+2.64,2.66,.106,1.14,1.15,0x635750)
    f.panel(x,y+.55,2.5,.03,1.053,0xa99780)
    f.pane(x,y+.99,2.39,1.54,1.06,(seed+2)%12)
    f.panel(x,y+.99,.04,1.55,1.067,tint)
  }else{
    rail(f,x,y,2.51,1.032,lod,0x9f8070)
    for(const k of [-1,1])f.box(x+1.23*k,y,.035,1.02,1.04,1.06,0x685348,true)
  }
}
// Trim the upper glazing to the arch itself. A single rectangular pane
// would protrude through the plaster at both corners of the curved reveal.
function archedGlass(f:Face,x:number,y:number,width:number,height:number,top:number,d:number,key:number,color:number){
  const buf=f.batches.glass,idx=key%12
  function vertex(k:number,upper:boolean){
    const t=k/12,dx=width*(t-.5)
    const dy=upper?Math.min(height,top-y+Math.sqrt(1.47**2-dx*dx)) : 0
    f.vertex(buf,[x+dx,y+dy,d],color,(idx%4+.01)/4+t*.245,1-((idx>>2)+.99)/4+.245*dy/height)
  }
  for(let j=0;j<12;j++){
    vertex(j,false);vertex(j+1,false);vertex(j+1,true);vertex(j,true)
    buf.quad()
  }
}
function loggia(f:Face,x:number,y:number,rise:number,seed:number,tint:number,lod:Level,shop:boolean){
  const r=1.49,start=y+.82,top=start+rise*1.305
  const base=shop?y+rise+.46:start
  f.panel(x,base,r*2,top-base+.014,.051,0x493f39)
  const parts=lod===0?16:8
  const point=(i:number,rad:number,d:number):Vertex=>[x+rad*Math.cos(Math.PI*i/parts),top+rad*Math.sin(Math.PI*i/parts),d]
  for(let j=0;j<parts;j++){
    f.poly([x,top,.05],point(j,r,.05),point(j+1,r,.05),[x,top,.05],0x50463c)
    if(lod===0){
      f.poly(point(j,r,.05),point(j,r,.213),point(j+1,r,.213),point(j+1,r,.05),0x896e5e,.79)
      f.poly(point(j,r,.213),point(j,r+.124,.212),point(j+1,r+.124,.212),point(j+1,r,.213),tint)
    }
  }
  if(lod===0)for(const s of [-1,1]){
    f.box(x+s*(r+.05),base,.113,top-base,.199,.21,tint)
    f.box(x+s*r,top-.111,.346,.159,.28,.31,0xdbc7b1)
  }
  for(let i=0;i<3;i++){
    if(i===0&&shop)continue
    const k=seed+i*76,bottom=start+i*rise-.1*i
    const glazed=hash(k)>.49
    if(i===2)f.panel(x,bottom,r*2,2.46,.063,0x453b35)
    const tone=hash(k-7)>.6?0xc4bbb3:0xf5f0ea
    if(i===1&&lod!==2){
      if(glazed)archedGlass(f,x,bottom+.89,2.88,1.57,top,.156,k+3,tone)
      else archedGlass(f,x,bottom+.34,2.16,2.01,top,.074,k,0x948575)
    }else if(i===1)f.pane(x,bottom+.86,1.69,1.34,.156,(k+3)%12,tone)
    else if(glazed)f.pane(x,bottom+.89,2.87,1.54,.156,(k+3)%12,tone)
    else f.pane(x,bottom+.34,2.16,2.006,.074,k%12,0x948575)
    if(i===0||glazed){
      f.panel(x,bottom,r*2,.85,.16,glazed&&i!==0?0xc9b8a9:0xd9cfc3)
      if(lod===0&&i===0){
        for(let j=-6;j<=6;j++){
          const m=x+.216*j
          f.panel(m,bottom+.13,.112,.57,.17,0x998b80)
          f.panel(m,bottom+.244,.079,.306,.176,0xbcb4ae)
        }
      }
    }else rail(f,x,bottom,2.92,.17,lod,0x917c68)
    if(lod!==2)f.box(x,bottom-.019,3.02,.124,.232,.24,0x877769)
    if(lod===0){
      f.box(x,bottom+.83,3.016,.087,.253,.26,0xe4d8cc)
      if(glazed)for(const k of [-1,1])f.panel(x+k*.488,bottom+.86,.047,1.58,.196,0xe1d9c7)
    }
  }
}

// Outer sides run north-west/south-east along the shorter wing and perpendicular
// along the longer wing. The almost equally long inner edge must retain its doors.
export function quarter(id:number,f:Face,y:number,rise:number,lod:Level,shops:Frontage[]|undefined,height:Elevation):boolean{
  if(backCourt(id,f,y,rise,lod,height))return true
  if(id===164372316&&f.length<14&&f.u<-.7){
    f.panel(3.22,y+.41,6.43,5.25,.045,0xe2a88d,f.batches.stucco)
    f.box(3.4,y+3.33,6.188,.781,.291,.338,0x246ca4)
    f.text('ПАРИКМАХЕРСКАЯ',3.4,y+3.376,.698,.302)
    return true
  }
  if(id===164372326&&f.length<14&&f.v<-.7){
    yellowGable(f,y,rise)
    return true
  }
  if((id===164372316&&f.length>30&&f.v>.7)||(id===164372326&&f.length>30&&f.u<-.7)){
    ochre(f,y,rise,lod,id===164372316)
    return true
  }
  if(id===118587485&&f.length<12.12&&f.v>.75){
    f.panel(f.length/2,y-1.41,f.length,3.153,.062,0x843f30,f.batches.stucco,3,.52)
    for(let i=0;i<3;i++)for(const x of [.211,.5,.789])windowBay(f,x*f.length,y+1.91+i*rise,1.754,1.74,i*3,lod)
    return true
  }
  if((id===118587485||id===118587612)&&f.length>36&&f.u>.7){
    opposite(id===118587485,f,y,rise,lod)
    return true
  }
  if(id===118587605){sportsSchool(f,y,rise,lod);return true}
  const tint=quarterColors.get(id)
  if(!tint)return false
  const w=f.length,top=y+3*rise+.66
  if(w<14){
    if(lod===0)for(let i=0;i<3;i++)f.panel(w/2,y+1.3+i*rise,w-.22,.032,.02,0xb49583)
    return true
  }
  const long=w>43
  if(!long&&(w<31||Math.abs(f.u)<.7))return false
  const seed=id+(long?401:0),count=long?4:3,spacing=(w-4.58)/(count-1)
  hip(f,top+(long?.043:.069),seed,lod)
  if(id===138150858){
    schoolCorner(f,y,rise,long,lod)
    if(lod===0)for(const [x,h] of long?[[4.48,8.73],[8.06,3.07],[15.21,7.16]]:[[w-13.57,3.18]])condenser(f,x,y+h)
  }else if(lod===0)for(const x of [.39,w-.39]){
    f.box(x,y+.09,.107,top-y-.31,.171,.148,0x897668)
    for(let i=0;i<5;i++)f.panel(x,y+.71+i*2.24,.134,.057,.176,0x574537)
  }
  if(id===164433990)corner(f,y,rise,long,lod)
  const occupied=(x:number,width:number)=>!!shops?.some(s=>Math.abs(x-s.center)<(width+s.width)*.5+.19)
  for(let i=0;i<count;i++){
    const l=2.29+i*spacing
    if(id===138150858&&(long?i===0:i===count-1))continue
    if(id===164433990&&(long?i===0:i===count-1)){
      windowBay(f,l,y+rise+1.32,1.53,1.74,6,lod)
      windowBay(f,l,y+2*rise+1.32,1.53,1.74,0,lod)
    }else if(!(id===138150858&&long&&i===1))loggia(f,l,y,rise,seed+i*41,tint,lod,occupied(l,3.13)||id===164433990&&(long?i===1:i===0))
    if(i===count-1||id===138150858&&!long&&i===1)continue
    for(let j=1;j<=3;j++){
      const x=l+spacing*j/4
      for(let level=0;level<3;level++){
        const k=seed+71*i+j*31+level*73,base=y+level*rise
        if(id===164433990&&(long?x<16.3:x>w-16.3)&&(level===0||j===2))continue
        if(level===0&&occupied(x,j===2?3.33:1.69))continue
        if(j===2&&level===0) {
          for(const s of [-1,1])windowBay(f,x+s*.958,base+1.21,1.41,1.83,k+s,lod)
        }else{
          const center=j===2&&level===1
          windowBay(f,x,base+(center?.59:1.21),center?1.84:1.58,center?2.45:1.83,k,lod)
          if(center)balcony(f,x,base+.44,k+53,lod)
          if(j===2&&level===2&&lod===0)f.box(x,base+.91,1.18,.07,.39,.4,0x594741)
          if(level>0&&j!==2&&lod===0&&hash(k+829)>.827){
            f.box(x+1.37,base+1.1,.78,.564,.413,.43,0xd3cac0)
            for(let a=0;a<10;a++)f.panel(x+1.28,base+1.15+.046*a,.481,.022,.416,0x786d66)
          }
        }
      }
    }
  }
  return true
}

// The school has twin ashlar portals. Only the western door has the red barrel
// canopy in the regional council's photo series at zor.gov.ua/node/2058.
function schoolPortal(f:Face,y:number,s:Staircase,lod:Level){
  const c=s.center*f.length,west=s.center<.5,b=y+s.rise
  const stone=0xc1ab8d, arch=y+4.73
  for(let j=0;j<=s.count;j++){
    const front=s.landing+tread*j,h=b-riser*j,w=s.width+j*.14
    f.box(c,h-.159,w,.16,front,front+.08,j%2?0xaa8c75:0x997964)
  }
  f.box(c,b-s.count*riser-1.4,s.width+.14*s.count,1.4,s.landing+s.count*tread,s.landing+s.count*tread+.04,0x775e56)
  f.box(c,b,3.76,arch-b,.17,.19,stone)
  f.box(c,b,2.37,2.76,.216,.26,0x877666)
  f.panel(c,b,2.22,2.67,.239,0xecebe0)
  for(const side of [-1,1]){
    if(west)f.pane(c+.532*side,b+1.06,.91,1.42,.251,9)
    else f.panel(c+.532*side,b+.66,.928,1.84,.251,0xd5d4c9)
    f.box(c+side*1.97,b,.58,arch-b,.253,.28,stone)
    f.box(c+side*1.98,arch-.148,.94,.18,.373,.41,0xad987d)
    if(lod===0)for(let i=0;i<(west?4:6);i++)f.box(c+side*2.19,b+i*.73,.328,.33,.291,.329,stone)
  }
  f.box(c,arch-.47,2.87,.174,.404,.442,0xb59b7e)
  for(let i=0;i<20;i++){
    const p=(k:number,r:number,d:number):Vertex=>[c+r*Math.cos(Math.PI*k/20),arch+r*Math.sin(Math.PI*k/20),d]
    f.poly([c,arch,.173],p(i,2.07,.173),p(i+1,2.07,.173),[c,arch,.173],stone)
    f.poly(p(i,1.82,.33),p(i,2.08,.33),p(i+1,2.08,.33),p(i+1,1.82,.33),0xd3bea0)
    if(lod===0){
      f.poly(p(i,1.82,.159),p(i,1.82,.33),p(i+1,1.82,.33),p(i+1,1.82,.159),0x8e765e)
      f.poly(p(i,2.08,.33),p(i,2.08,.012),p(i+1,2.08,.012),p(i+1,2.08,.33),0xaf9878)
      const q=(k:number,r:number,d:number):Vertex=>[c+r*Math.cos(k*Math.PI/10),arch+.63+r*Math.sin(k*Math.PI/10),d]
      f.poly(q(i,.42,.299),q(i,.545,.299),q(i+1,.545,.299),q(i+1,.42,.299),0x7d6d59)
      f.poly(q(i,.42,.294),q(i,.235,.38),q(i+1,.235,.38),q(i+1,.42,.294),0xab9274)
    }
  }
  f.box(c,arch+1.83,.33,.439,.394,.429,stone)
  if(lod===0){
    f.box(c,arch-.225,2.98,.082,.459,.5,0xe0c5a0)
    for(const k of [-1,1]){
      f.box(c+k*.49,b+.82,.31,.071,.268,.063,0x605246)
      f.box(c+k*1.22,b,.126,2.96,.274,.289,0xd5c1a4)
      f.box(c+k*1.33,b+2.88,.234,.152,.308,.323,0x947960)
      if(!west)for(let r=0;r<5;r++)f.panel(c+k*.537,b+.73+r*.074,.97,.038,.26,0xb4a38c)
      for(let i=0;i<8;i++){
        const r=.48+.126*i,up=arch+.31+.027*i
        const xp=c+k*r
        f.poly([xp,up,.234],[xp+k*.105,up+.063,.234],[xp+k*(.15-i*.016),up+.25-i*.023,.244],[xp,up+.196-i*.021,.245],0xa1876d)
        const dx=k*(1.64-.38*i/8),dy=b+.167+i*(arch-b-.25)/8
        f.poly([c+dx,dy,.261],[c+dx+k*.117,dy+.06,.261],[c+dx+k*.155,dy+.24,.265],[c+dx,dy+.172,.261],0xa58c74)
      }
    }
    f.box(c,b-.2,4.45,.219,.36,.49,0x86695c)
    f.panel(c,arch+.44,.453,.382,.28,0xbaa084)
    for(const k of [-1,1])f.panel(c+k*.094,arch+.69,.069,.057,.311,0x785e47)
    f.panel(c,arch+.521,.127,.029,.321,0x735640)
  }
  if(!west)return
  f.panel(c-2.78,b+1.63,.64,.709,.109,0x193158)
  f.panel(c-2.78,b+2.48,.64,.183,.109,0x193158)
  for(let i=0;i<12;i++){
    const p=(k:number,d:number,h=0):Vertex=>[c+(k-6)*.373,b+2.88+.91*Math.cos((k-6)*Math.PI/12)+h,d]
    f.poly(p(i,2.81),p(i+1,2.81),p(i+1,.155),p(i,.155),i%2?0x903e30:0x803327)
    f.poly(p(i,.155,-.061),p(i+1,.155,-.061),p(i+1,2.81,-.061),p(i,2.81,-.061),0x4a302b)
    f.poly(p(i,2.81,-.07),p(i+1,2.81,-.07),p(i+1,2.81),p(i,2.81),0x514a45)
  }
  if(lod===0){
    f.box(c,b+2.862,4.42,.047,2.774,.048,0x9b9b91)
    f.panel(c-2.78,b+2.014,.458,.024,.132,0xecdaac)
    for(let j=0;j<4;j++)f.panel(c-2.78,b+1.735+.046*j,.475-.026*j,.013,.132,0xe8d6a8)
    f.text('7',c-2.78,b+2.491,.15,.138)
    for(let j=1;j<8;j++){
      const d=.15+j*.323
      for(let i=0;i<12;i++){
        const p=(k:number,d:number):Vertex=>[c+(k-6)*.373,b+2.889+.91*Math.cos((k-6)*Math.PI/12),d]
        f.poly(p(i,d+.023),p(i+1,d+.023),p(i+1,d),p(i,d),0x6f2e25)
      }
    }
  }
  for(const k of [-1,1]){
    f.box(c+k*1.76,b,.082,3.108,2.39,.088,0xcac9c0,true)
    f.box(c+k*1.76,b+.91,.059,.066,2.36,2.098,0xd0d0cb,true)
    if(lod===0)for(let j=0;j<4;j++)f.box(c+k*1.76,b,.044,.93,.44+j*.508,.042,0xc6c5bf,true)
  }
}

function sportsSchool(f:Face,y:number,rise:number,lod:Level){
  const w=f.length,front=w>50,t=y+rise*4+.66,mid=y+rise*2+.38
  const flank=w>23&&!front,wing=w>14.35&&w<21.67
  const baseHeight=(x:number)=>y+(front?Math.max(.67,1.489-x*.044):flank&&f.u<0?1.42:.71)
  f.poly([0,y-2.2,.028],[w,y-2.2,.028],[w,baseHeight(w),.028],[0,baseHeight(0),.028],0x73574d)
  f.box(w/2,t-.079,w+1.14,.118,.728,.83,0x67443a)
  if(lod!==2){
    f.box(w/2,mid-.172,w+.18,.19,.13,.164,0xb5a690)
    f.box(w/2,mid,w+.35,.099,.21,.276,0x8d7c6c)
    f.box(w/2,mid+.143,w+.39,.076,.247,.27,0xb5a994)
    if(lod===0)for(const x of [.3,w-.3]){
      f.box(x,y-.83,.091,t-y+.89,.291,.138,0xdcd6c6)
      f.box(x,t-.138,.107,.106,.604,.391,0xdcd6c6)
    }
  }
  if(front){
    const c:Vertex=[7.55,t+1.84,-7.55],e:Vertex=[w-7.55,t+1.84,-7.55]
    f.poly([-.69,t,.69],[w+.69,t,.69],e,c,0x954e44)
    f.poly([w+.69,t,-15.79],[-.69,t,-15.79],c,e,0x854535)
    f.poly([-.69,t,-15.79],[-.69,t,.69],c,c,0x714238)
    f.poly([w+.69,t,.69],[w+.69,t,-15.79],e,e,0x714238)
    for(const door of lyceumSteps(w))schoolPortal(f,y,door,lod)
  }
  if(wing){
    const base=y+4.18
    f.box(w/2,base,w+.51,.209,.53,.6,0x755545)
    f.poly([-.25,base+.205,.535],[w+.25,base+.205,.535],[w+.25,base+.832,0],[-.25,base+.832,0],0x904939)
    f.panel(w/2,t-2.42,1.26,1.12,.03,0xab9c8b)
    f.panel(w/2,t-2.31,1.061,.892,.058,0xe4d9c5)
  }
  const n=front?17:flank?7:Math.max(2,Math.floor(w/2.89))
  const inset=front?7.905:1.82
  for(let i=0;i<n;i++){
    const x=inset+(w-2*inset)*i/(n-1)
    for(let j=0;j<(wing?1:4);j++){
      const base=y+1.57+rise*j
      if(!wing&&j>1&&front&&lod!==2){
        f.panel(x,base-.16,2.03,2.45,.059,0xaf9f8b)
        f.panel(x,base-.062,1.92,2.31,.061,0xeae1cd)
      }
      const pane=[0,6,3,0,9,6][(i+j*3)%6]
      f.pane(x,base,1.689,2.181,.091,pane,hash(771*i+52*j)>.79?0xe3e1db:0xfffefa)
      if(lod===0){
        f.box(x,base-.06,1.86,.087,.179,.192,0xdedbd1)
        if(!j&&(front||wing))for(let k=-3;k<=3;k++)f.panel(x+k*.221,base,.025,2.178,.164,0xc0c1bf)
      }
    }
  }
}

// These two rectangular elevations across Pravdy have pale brick and rectangular
// enclosures, distinct from the tall loggias in the quarter beside the school.
function opposite(five:boolean,f:Face,y:number,rise:number,lod:Level){
  const w=f.length,n=five?15:11,span=(w-.67)/n,top=y+3*rise+.66
  if(five)hip(f,top+.025,487,lod)
  const plinth=five?1.74:.85
  f.panel(w/2,y-1.55,w,1.55+plinth,.063,0x813f39,f.batches.stucco,2.61,.47)
  f.box(w/2,y+plinth-.1,w,.08,.095,.124,0x934944)
  if(lod===0)for(const k of [.35,w-.35]){
    f.box(k,y-.39,.105,top-y+.24,.18,.236,0xa9a59a)
    for(let j=0;j<6;j++)f.panel(k,y+1.62*j+1.43,.144,.066,.197,0x61564f)
  }
  const xAt=(i:number)=>.335+(i+.5)*span
  for(let i=0;i<n;i++){
    const x=xAt(i)
    const corner=five&&(i===0||i===n-1)
    for(let j=0;j<3;j++){
      const a=(five?118587485:118587612)+i*79+j*34
      const base=y+j*rise+(five?.961:.59)
      const frame=[0,6,3,9,1,0,7,6,0,6,3][(i*4+j*7)%11]
      if(corner){
        const c=j===0?0x745142:0xe3ddd2
        f.panel(x,base-.098,2.87,3.224,.091,0x382f27)
        f.panel(x,base,2.746,.976,.121,j===0?0xbbb19e:c)
        f.pane(x,base+.948,2.754,2.034,.123,frame,c)
        if(lod===0){
          f.box(x,base-.036,2.88,.123,.157,.182,0x76685b)
          f.box(x,base+.862,2.82,.089,.166,.19,0xbcb2a5)
          for(let k=-1;k<=1;k++)f.panel(x+.674*k,base+.957,.044,2.043,.151,c)
          if(j===0)for(let k=-6;k<=6;k++){
            f.panel(x+.202*k,base+.128,.118,.672,.156,0x58483f)
            f.panel(x+.202*k,base+.322,.068,.354,.161,0x796a5a)
          }
        }
      }else if(j>0&&(five?(i===3||i===7||i===11):(i===2||i===8))){
        const tone=five?(j===1?0xb98848:0xaaa9a5):j===1?0xb6b6aa:0xa28160
        const d=1.084,ww=2.93
        if(lod===2){f.panel(x,base,ww,.92,.28,tone);f.pane(x,base+.96,ww,1.69,.14,frame);continue}
        f.box(x,base-.144,ww+.16,.166,d+.059,d+.109,0x76665c)
        f.box(x,base,ww,2.78,d,d+.056,tone)
        f.box(x,base+2.72,ww+.27,.132,d+.116,d+.168,0x544a42)
        f.pane(x,base+.952,ww-.117,1.697,d+.018,frame)
        if(lod===0){
          for(let k=-1;k<=1;k++)f.panel(x+k*.712,base+.942,.052,1.73,d+.025,j===1?0x765235:0xc4c1bc)
          for(let k=0;k<6;k++)f.panel(x,base+.037+k*.142,ww,.022,d+.032,j===1?0x896338:0x77746c)
          f.panel(x,base+.903,ww,.068,d+.04,0x5d5347)
        }
      }else{
        const start=base+(five&&j===0?.96:.719)
        windowBay(f,x,start,1.792,1.785,frame,lod)
        if(i>1&&hash(a)>.841&&lod===0)condenser(f,x-1.292,start+1.47)
        if(lod===0&&j===0&&hash(a+59)>.58)for(let k=-4;k<=4;k++)f.panel(x+.196*k,start,.023,1.79,.165,0x52483e)
      }
    }
  }
  if(five){
    const x=xAt(0)+1.715,b=y+3.734,paint=0x87362c
    f.panel(x,b+.419,.314,.057,.106,paint)
    f.panel(x-.143,b+.209,.061,.224,.106,paint)
    f.panel(x-.031,b+.211,.244,.057,.106,paint)
    for(let i=0;i<11;i++){
      const u=Math.PI*(.466-i*.124),v=u-.124*Math.PI
      strip(f,x+.138*Math.cos(u),b+.119+.124*Math.sin(u),x+.138*Math.cos(v),b+.119+.124*Math.sin(v),.11,.062,paint)
    }
  }
}

// The two-storey ochre block beside the kiosk has paired shallow arches in
// the centre, plus one at either end, unlike the taller arcades next door.
function ochre(f:Face,y:number,rise:number,lod:Level,barber:boolean){
  const w=f.length,bay=(w-1.46)/10
  f.box(w/2,y+rise+.183,w+.11,.11,.12,.144,0xc7ae81)
  f.box(w/2,y+rise+.302,w+.22,.076,.196,.217,0xe9d0ac)
  f.panel(w/2,y-.54,w,1.25,.068,0xb59e87,f.batches.stucco,2.71,.62)
  for(let i=0;i<10;i++){
    const x=.73+bay*(i+.5)
    if(i===0||i===4||i===5||i===9){
      const top=y+2.99,r=1.243,h=.526
      f.panel(x,y+.744,2*r,2.25,.072,0x4b4138)
      f.pane(x,y+1.352,2*r-.157,1.619,.103,i===4?3:1)
      for(let j=0;j<16;j++){
        const p=(k:number,m:number,d:number):Vertex=>[x+(r+m)*Math.cos(Math.PI*k/16),top+(h+m)*Math.sin(Math.PI*k/16),d]
        f.poly([x,top,.055],p(j,0,.055),p(j+1,0,.055),[x,top,.055],0x51646a)
        f.poly(p(j,0,.161),p(j,.11,.161),p(j+1,.11,.161),p(j+1,0,.161),0xffeac4)
        if(lod===0)f.poly(p(j,0,.065),p(j,0,.161),p(j+1,0,.161),p(j+1,0,.065),0x9b7d62)
      }
      for(const k of [-1,1]){
        f.box(x+k*1.297,y+.729,.112,2.26,.162,.174,0xdec292)
        f.panel(x+k*.46,y+1.304,.043,2.13,.167,0xf1edda)
      }
      f.box(x,y+2.944,2.52,.069,.182,.194,0xe6d7ba)
      f.box(x,y+1.306,2.57,.122,.252,.296,0xe3d8c5)
      if(i===0||i===9){
        for(let a=-5;a<=5;a++){
          const u=x+.219*a
          f.panel(u,y+.787,.111,.547,.191,0xf1ecdd)
          if(lod===0)f.panel(u,y+.948,.165,.192,.194,0xe0dac9)
        }
      }else f.panel(x,y+.744,2.43,.55,.171,0xc59c75)
      if(barber&&i===0){
        const s=barberLanding(w),b=y+s.rise
        f.box(x,b-riser-.52,s.width+.14,.52,s.landing+tread,s.landing+tread+.05,0x756458)
        f.box(x,b-riser,s.width,riser,s.landing,s.landing+.05,0x9f8a76)
        f.box(x,b,2.3,2.75,.266,.29,0x432f25)
        f.pane(x,y+.42,2.16,2.49,.273,13)
        f.box(x,y+3.17,2.82,.14,1.13,1.16,0x302e30)
      }
    }else{
      windowBay(f,x,y+1.124,1.61,1.83,i%7,lod)
      if(barber&&i<4)for(let k=-4;k<=4;k++)f.panel(x+.181*k,y+1.116,.03,1.851,.169,0xf3edda)
    }
    if(i===2||i===7){
      f.box(x,y+rise+.416,2.97,2.83,.903,.954,i===2?0xb7b7b0:0xeee5d9)
      f.pane(x,y+rise+1.47,2.786,1.69,.917,i===2?10:6)
      f.box(x,y+rise+3.204,3.08,.084,1.03,1.07,0x695c48)
    }else windowBay(f,x,y+rise+1.137,1.66,1.826,[1,3,6,0][i%4],lod)
    if(lod===0&&(i===3||i===8))condenser(f,x-.463,y+rise+.433,true)
  }
}

// The corner shows the same round gable opening as the second archival photo.
// The 2015 shop bays and replacement glazing are reconstructed separately.
function corner(f:Face,y:number,rise:number,long:boolean,lod:Level){
  const w=f.length,axis=long?9.2:w-9.95,shop=long?8.2:w-8.2
  const top=y+3*rise+.66
  const project=(x:number)=>long?x:w-x
  const tip:Vertex=[axis,top+2.61,.436]
  f.poly([axis-4.14,top-.32,.436],[axis+4.14,top-.32,.436],tip,tip,0xe5ac90)
  for(const k of [-1,1]){
    strip(f,axis+k*4.37,top-.37,axis,top+2.74,.486,.21,0x745544)
    strip(f,axis+k*4.08,top-.47,axis,top+2.517,.469,.133,0xdeb8a0)
  }
  for(let i=0;i<23;i++){
    const p=(k:number,r:number):Vertex=>[axis+r*Math.cos(2*Math.PI*k/23),top+.746+r*Math.sin(2*Math.PI*k/23),.503]
    f.poly([axis,top+.746,.503],p(i,.438),p(i+1,.438),[axis,top+.746,.503],0x493c34)
    f.poly(p(i,.42),p(i,.61),p(i+1,.61),p(i+1,.42),0xedcfaf)
  }
  windowBay(f,axis,y+rise+1.23,1.63,1.78,3,lod)
  f.box(axis,y+2*rise+.537,2.56,2.855,.85,.89,long?0xc5b6a4:0xe9e3d9)
  f.pane(axis,y+2*rise+1.452,2.356,1.72,.869,long?3:6)
  f.box(axis,y+2*rise+3.336,2.74,.102,.91,.99,0x765b52)
  f.box(shop,y-.77,16.4,4.699,.117,.157,0x813937)
  f.box(shop,y-.838,16.4,1.45,.158,.197,0x413532)
  for(let i=0;i<9;i++)f.panel(shop,y+.573+i*.362,16.4,.032,.162,0x60292b)
  for(let i=0;i<5;i++){
    const door=i===(long?3:2),x=project(2.313+i*2.857)
    const base=y+(long?.141:.523)+(door?0:.288)
    f.box(x,base,1.896,door?2.74:2.323,.203,.239,0x602f28)
    f.pane(x,base+.077,1.713,door?2.62:2.173,.225,door?3:0,door?0xa69f94:0xe4ded5)
    if(door) {
      f.box(x,base-.15,2.52,.15,.77,.899,0x96473b)
      f.box(x,base-.49,2.674,.34,1.11,1.156,0x803c34)
    }else if(lod===0){
      for(let k=-6;k<=6;k++)f.panel(x+k*.13,base+.053,.025,2.246,.244,0x301f19)
      for(let h=.35;h<2;h+=.52)f.panel(x,base+h,1.746,.033,.249,0x35231c)
    }
  }
  f.box(shop,y+3.419,16.42,.547,.29,.325,0xffd72a)
  f.text('СЕРВИСНЫЙ ЦЕНТР',shop,y+3.438,.498,.298,0x152e89)
  f.panel(project(.792),y+2.67,.562,.599,.254,0xf5dd92)
  f.text(long?'7':'2',project(.792),y+2.701,.496,.268,0x42202a)
  if(!long){
    f.panel(2.276,y+.778,3.1,3.183,.262,0x397756)
    f.pane(2.27,y+.921,2.763,2.311,.288,1)
    f.box(2.29,y+3.261,4.232,.59,.333,.418,0x488461)
    f.text('HEALTH   BEAUTY',2.29,y+3.324,.425,.344)
  }
}

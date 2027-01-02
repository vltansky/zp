import {markDoor} from '../doorways.ts'
import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {shopfronts} from '../storefronts.ts'
import {centre,half,motorHall,portal} from './entrances/marketBuildings.ts'
import {marketHalls} from './scenery/marketHalls.ts'
import type {BuildingHooks,Place} from './place.ts'

type Shell=Parameters<NonNullable<BuildingHooks['facade']>>[0]
const frame=0xd7d4c7,iron=0x43474b,glass=0x526674,blue=0x285881,green=0x91a56d

// Approximate bays and material divisions on the photographed street faces.
// Index in the original footprint, before reversing the edge for Face.
const hallWalls=new Map<number,[number,number]>([
  [353742189,[5,blue]],[353744468,[11,0x956744]],[353744482,[1,0xc28652]],
  [353744524,[1,green]],[431096610,[7,0xc2bbae]],[431096716,[3,0x966344]]
])

function hallRoof(f:Face,edge:number,top:number,depth:number){
  const w=f.length,ridge=top+2.45,sheet=0x797369
  if(edge%2===0){
    f.poly([0,top,0],[w,top,0],[w/2,ridge,0],[w/2,ridge,0],green)
    return
  }
  f.poly([0,top,0],[w,top,0],[w,ridge,-depth/2],[0,ridge,-depth/2],sheet)
  if(edge!==1)return
  // The short transverse gable above the lime street wall meets the main pitch.
  const x=w*.55,l=x-4.1,r=x+4.1,h=top+2.04
  f.poly([l,top,.12],[r,top,.12],[x,h,.12],[x,h,.12],green)
  f.poly([l,top,.13],[x,h,.13],[x,h,-depth*.42],[l,top,.13],sheet)
  f.poly([x,h,.13],[r,top,.13],[x,h,-depth*.42],[x,h,.13],sheet)
  f.poly([x-.58,top+.48,.14],[x+.58,top+.48,.14],[x,top+.96,.14],[x,top+.96,.14],iron)
}

function archedLight(f:Face,x:number,y:number,width:number,lod:number){
  const r=width/2,n=lod===2?3:lod?4:8
  f.panel(x,y-.57,width,.57,.036,frame)
  f.panel(x,y-.57,width-.3,.58,.05,0x344241)
  for(let i=0;i<n;i++){
    const a=Math.PI*i/n,c=Math.PI*(i+1)/n
    const at=(angle:number,s:number,d:number):[number,number,number]=>[x+r*s*Math.cos(angle),y+1.36*s*Math.sin(angle),d]
    f.poly(at(a,1,.036),at(c,1,.036),at(c,.86,.036),at(a,.86,.036),frame)
    f.poly([x,y,.036],at(a,.86,.036),at(c,.86,.036),[x,y,.036],0x344241)
  }
  if(!lod)f.panel(x,y-.57,.085,1.82,.066,frame)
}

function drawHall({building,b,top,bottom,elevation,lod}:Shell):void{
  const {id,p}=building,[front,wall]=hallWalls.get(id)!
  const brick=id===353744468||id===353744482||id===431096716
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    f.setGrade(grade(0),grade(w),top)
    f.panel(m,bottom,w,top-bottom,0,wall,brick?b.brick:b.plain)
    f.panel(m,bottom,w,grade(m)-bottom+.23,.012,iron)
    f.panel(m,top-.18,w,.18,.025,iron)
    if(id===353744524)hallRoof(f,i,top,Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]))
    if(i!==front)continue
    if(id===353742189){
      const n=lod===2?14:30,span=w/n
      f.panel(m,top-6.9,w,3.62,.025,frame)
      f.panel(m,top-3.32,w,.19,.058,0xc69749)
      for(let j=0;j<n;j++){
        const x=(j+.5)*span,g=grade(x)
        f.panel(x,g+.11,span-.42,Math.max(.2,top-7.04-g),.04,0xb5b8b7)
        f.pane(x,top-6.05,span-.16,2.58,.044,2,glass,true)
        f.panel(x,top-3,span*.56,2.29,.033,frame)
        f.pane(x,top-2.94,span*.56-.12,1.14,.05,1,glass,true)
        if(!lod){
          f.panel(x,top-6.05,.09,2.58,.063,frame)
          f.panel(x,top-4.11,span-.16,.095,.063,frame)
        }
      }
    }else if(id===353744468){
      f.panel(m,top-1.03,w,.18,.028,0x654435)
      for(let j=0;j<17;j++)archedLight(f,(j+.5)*w/17,top-2.76,3.7,lod)
      f.panel(m,bottom,w,top-3.32-bottom,.069,0x3e7463)
    }else if(id===353744482){
      f.panel(m,top-4.14,w,1.27,.035,0xd9a239)
      f.panel(m,top-.52,w,.2,.04,0x73392e)
      for(let j=0;j<10;j++){
        const x=(j+.5)*w/10
        f.panel(x,top-2.82,3.56,2.1,.036,frame)
        f.pane(x,top-2.74,3.4,1.94,.052,2,0x454e4f,true)
      }
    }else if(id===353744524){
      f.panel(m,top-.57,w,.11,.038,0x49613b)
      for(let j=0;j<6;j++){
        const x=(j+.5)*w/6,g=grade(x)
        if(j===3)continue
        f.panel(x,g+.12,5.8,Math.max(.2,top-g-.81),.034,0x56744a)
        f.panel(x,g+.2,5.57,Math.max(.2,top-g-1),.05,j<3?0x888b7d:0x3f614b)
      }
    }else if(id===431096610){
      f.panel(m,top-4.08,w-1,3.55,.033,0x395d89)
      const n=lod===2?8:17
      for(let j=0;j<n;j++){
        const x=(j+.5)*w/n,g=grade(x)
        f.pane(x,g+.29,w/n-.23,Math.max(.2,top-4.49-g),.042,2,glass,true)
      }
    }else{
      f.panel(m,top-5.38,w-.93,4.07,.032,0x51382a)
      f.pane(m,top-4.07,w-1.33,2.48,.053,2,0x63564a,true)
      f.poly([0,top-.61,.036],[w,top-.61,.036],[w,top+.65,.036],[0,top-.55,.036],wall)
      f.poly([0,top-.55,.06],[w,top+.65,.06],[w,top+.87,.06],[0,top-.33,.06],iron)
      f.poly([0,top-.33,.06],[w,top+.87,.06],[w,top+.65,.06],[0,top-.55,.06],iron)
    }
  }
}

// Existing game entrances, measured along the outward-facing wall in units
// of its length. Keep the count, moving doors clear of shared walls and the drive.
const paired=[5/26,19/26]
function doors(id:number,i:number,w:number){
  switch(id){
    case motorHall:return i===3?[2.5/26,30/w,16.5/26,23.5/26]:i===1?[2.5/26,9.5/26,1-30/w]:[]
    case 353742112:return i===1?[.30,.35,16.5/40,23.5/40,30.5/40,37.5/40]:i===3?[2.5/40,9.5/40,16.5/40,23.5/40,30.5/40,37.5/40]:[]
    case 353742189:return i===4?[.25,.95]:i===0?[.5]:[]
    case 353744468:return i===11?[.08]:[]
    case 353744482:case 353744524:case 418518345:return i%2?paired:[]
    case 431096610:return i===7?[.5]:i===0?[.5]:[]
    case 513552273:return i%2?[]:[5/14]
    case 513552274:case 513552280:return i%2?[.5]:[]
    case 513552275:case 513552277:return i%2?[]:[5/30,19/30]
    case 513552276:return i%2?[]:[5/32,19/32]
    case 513552278:case 513552281:case 311086441:return i%2?[5/18]:[]
    case 513552279:return i%2?[5/16]:[]
    case 513552282:return i===4?[.5]:[]
    case 513552283:return i===0?[5/14]:[]
    case 513552287:return i===2?[5/12]:[]
    case 513552284:case 513552285:case 513552286:case 513552288:case 513552289:return i%2?[]:[.5]
    default:return []
  }
}

function motorFront(f:Face,i:number,{building,elevation,bottom,top,lod}:Shell){
  const w=f.length,wall=0xc1b697
  if(i%2===0){f.panel(w/2,bottom,w,top-bottom,0,wall);return}
  const {depth,head}=portal(building,elevation)
  const x=i===3?centre:w-centre,l=x-half,r=x+half
  f.panel(l/2,bottom,l,head-bottom,0,wall)
  f.panel((r+w)/2,bottom,w-r,head-bottom,0,wall)
  f.panel(w/2,head,w,top-head,0,wall)
  f.panel(w/2,top-.16,w,.16,.025,iron)
  if(i===3){
    f.poly([l,bottom,0],[l,bottom,-depth],[l,head,-depth],[l,head,0],0x736d5e)
    f.poly([r,bottom,-depth],[r,bottom,0],[r,head,0],[r,head,-depth],0x736d5e)
    f.poly([l,head,0],[l,head,-depth],[r,head,-depth],[r,head,0],0x4c4943)
    f.box(30,top-.08,22,1.05,.12,.45,wall,true)
    f.box(30,top+.92,22.2,.14,.17,.54,iron,true)
    f.panel(35,head-3.85,10.7,3.7,.035,glass)
    if(!lod)for(let k=30;k<=40;k++)f.panel(k,head-3.85,.09,3.7,.06,frame)
    f.box(30,head-.12,19,.3,1.48,1.55,iron,true)
  }
  for(let j=0;j<18;j++){
    const a=(j+.5)*w/18,main=i===3&&a>19&&a<41
    f.panel(a,head+.56,main?2.9:2,main?2.25:1.85,.034,frame)
    f.pane(a,head+.65,main?2.72:1.82,main?2.07:1.67,.052,1,glass,true)
    if(!lod)f.panel(a,head+.62,.075,main?2.1:1.7,.07,iron)
  }
}

// Screen unobserved interiors with neutral sheet metal rather than adding
// merchandise, names or a speculative second band of residential windows.
function tradingRow(f:Face,bottom:number,top:number,lod:number,front:boolean,base:number){
  const w=f.length,m=w/2
  f.panel(m,bottom,w,top-bottom,0,0xb3b4af)
  f.panel(m,top-.28,w,.28,.04,iron)
  const lintel=Math.min(base+2.86,top-.55)
  if(top-lintel>1.6){
    f.panel(m,lintel+.18,w,.7,.034,0x637986)
    if(!lod)for(let j=1;j<w/3;j++)f.panel(j*3,lintel+.18,.08,.7,.043,frame)
  }
  if(!front||lod===2)return
  f.panel(m,lintel,w,.18,.062,iron)
  const n=Math.max(1,Math.round(w/3.5)),span=w/n
  for(let k=0;k<n;k++){
    const x=(k+.5)*span
    f.panel(x,bottom,span-.16,lintel-bottom,.028,0x878f92)
    if(!lod){
      f.panel(x,lintel-.14,span-.16,.13,.05,0x5f6d70)
      for(let j=1;j<5;j++)f.panel(x,lintel-.46*j,span-.16,.035,.047,0x666f73)
    }
  }
}

function shell(s:Shell){
  const {building,b,top,bottom,cap,ring,elevation,lod}=s,{id,p}=building
  const hall=hallWalls.has(id)
  if(id!==353744524)cap(b,ring,top,0x797b7c)
  if(hall)drawHall(s)
  for(const [i,a] of p.entries()){
    const start=p[(i+1)%p.length],f=new Face(start,a,b),w=f.length
    const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
    const entries=doors(id,i,w)
    if(id===motorHall)motorFront(f,i,s)
    else if(!hall)tradingRow(f,bottom,top,lod,!!entries.length||id===431096690,grade(w/2))
    for(const shop of shopfronts.get(building)?.get(start)??[]){
      const g=grade(shop.center)
      storefront(f,shop,g,id,Math.min(3.55,top-g),!lod)
    }
    if(lod===2)continue
    for(const t of entries){
      const x=w*t,g=grade(x)
      f.panel(x,g,1.45,2.43,.105,iron)
      f.panel(x,g+.06,1.23,2.26,.12,0x4f6169)
      if(!lod){
        f.panel(x,g+.78,1.06,1.36,.14,0x79909a)
        f.panel(x+.46,g+.9,.06,.35,.16,frame)
        markDoor(f,'door',x,g)
      }
    }
  }
  return true
}

export const place:Place={name:'market-buildings',buildings:Array.from(marketHalls.keys(),id=>[id,{shell}] as const)}

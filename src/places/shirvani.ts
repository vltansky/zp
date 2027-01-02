import {Face,type Vertex} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import {domeProfile,halfDisc,tangent,turned} from '../turnedForms.ts'
import {ridgedRoof} from '../roofline.ts'
import {bedBack,bedFront,beds,boothRing,booths,cafeDoor,cafeRing,shirvani,shopRing,tents,turret,yantar} from './scenery/shirvaniPlan.ts'
import type {BuildingHooks,Place} from './place.ts'
import type {Point} from '../types.ts'

const cream=0xe7d6b7,stone=0xcfc3ab,cherry=0x822b39,shade=0x54232d,plinth=0x65625b,glass=0x3e4a4b
const white=0xeeeae1,red=0xb6292f

// Overlay the old masonry arch and the darker inner window sash. The
// photographed surround is pale; the player's recollection gives cherry trim.
function arched(f:Face,x:number,g:number,w:number,h:number,lod:number,door=false){
  const r=w/2,spring=g+h-r,n=lod===0?14:7
  f.panel(x,g,w,h-r,.025,stone)
  halfDisc(f,x,spring,r,.025,stone,n)
  f.panel(x,g+.06,w-.23,h-r-.06,.05,cherry)
  halfDisc(f,x,spring,r-.115,.05,cherry,n)
  f.panel(x,g+.13,w-.38,h-r-.13,.075,glass)
  halfDisc(f,x,spring,r-.19,.075,glass,n)
  if(lod<2){
    f.pane(x,g+.16,w-.44,h-r-.24,.085,4,0x82969b)
    f.panel(x,spring-.045,w-.38,.07,.095,shade)
    f.panel(x,g+.13,.055,h-.32,.095,shade)
    if(door){
      f.panel(x,g+.23,w-.44,.54,.097,0x342f2b)
      f.panel(x+.20,g+.92,.045,.23,.11,0xd1bb93)
    }
  }
}

function walls(c:Parameters<NonNullable<BuildingHooks['replace']>>[0],p:Point[],colour:number,h:number){
  const {b,elevation}=c
  const y=p.reduce((n,q)=>n+elevation(...q)/p.length,0),low=Math.min(...p.map(q=>elevation(...q)))-.25
  const faces=p.map((q,i)=>new Face(p[(i+1)%p.length],q,b))
  for(const f of faces){
    const m=f.length/2
    f.panel(m,low,f.length,y+.45-low,0,plinth,b.basement)
    f.panel(m,y+.45,f.length,h-.45,0,colour,b.stucco)
    f.box(m,y+h-.12,f.length+.08,.12,.08,.08,colour)
  }
  return {y,faces,front:faces[1]}
}
function ground(f:Face,s:number,d:number,height:(x:number,z:number)=>number){
  return height(f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u)
}

const shop:BuildingHooks={replace(c){
  if(c.building.p.length!==14)return false
  const {elevation,lod}=c
  const {y,faces,front:f}=walls(c,shopRing,cream,3.05)
  const L=f.length,D=faces[0].length,top=y+3.05
  // Low red tiled roof and straight eaves, not a pagoda with upturned corners.
  ridgedRoof(f,top,D,top+.95,3.6,cherry,shade,.31)
  for(const face of faces){
    const m=face.length/2
    face.box(m,top-.12,face.length+.55,.16,.34,.36,shade,true)
  }
  if(lod<2){
    for(let i=1;i<=3;i++){
      const t=i*.21
      f.panel(L/2,top+t,L-.35,.032,.31-t*D/1.9,0x642631)
    }
  }
  // Two arched shop windows, then the domed shop entrance, then the café
  // windows and its independent farther door. Intermediate spacing estimated.
  for(const x of [8.8,12.0,22.3,25.15])arched(f,x,y+.55,2.25,2.2,lod)
  arched(f,cafeDoor,y+.04,1.8,2.54,lod,true)
  if(lod===0)markDoor(f,'shop',cafeDoor,ground(f,cafeDoor,0,elevation),{name:'Ширвани'})
  const side=faces[2]
  side.pane(side.length*.46,y+.72,2.85,2.0,.045,4,0xc3c7c1)
  if(lod<2)for(let k=-2;k<=2;k++)side.panel(side.length*.46+k*.52,y+.72,.07,2,.07,white)
  for(const x of [13.6,14.4])f.panel(x,y+2.25,.48,.3,.025,plinth)

  // Round projecting masonry portal and half-spherical cherry dome.
  const {s,d,r}=turret,n=lod===0?32:16,base=y
  turned(f,[s,d],[[r,base-.12],[r,base+3.38],[r+.10,base+3.38],
    [r+.10,base+3.68]],n,cream)
  turned(f,[s,d],domeProfile(r+.12,base+3.68,1.58,lod===0?12:6),n,cherry,.07)
  const door=tangent(f,[s,d],r+.025,Math.PI/2)
  arched(door,0,base+.04,1.68,2.68,lod,true)
  if(lod===0)markDoor(door,'shop',0,ground(f,s,d+r,elevation),{name:'Ширвани'})
  f.box(s,base+3.0,3.45,.34,d+r+.28,.62,cream,true)
  // The gold-toned roof lettering is legible in the older reference.
  for(const x of [20.4,25.7])f.box(x,top+.64,.055,.69,-.26,.055,shade)
  f.text('ШИРВАНИ',23.25,top+1.02,.76,-.24,0xd79943)
  // Knee-high white masonry piers, dark rail and irregular stone bed edges.
  for(const [a,b] of beds){
    const count=Math.ceil((b-a)/1.8)
    for(let i=0;i<=count;i++){
      const x=a+(b-a)*i/count,g=ground(f,x,bedBack,elevation)
      f.box(x,g,.31,.59,bedBack+.155,.31,0xcac9c1,true)
      if(lod<2)for(let k=1;k<=5;k++)f.box(x,g+k*.095,.314,.014,bedBack+.157,.314,0x93938c,true)
      f.box(x,g+.59,.39,.065,bedBack+.195,.39,0xe3e3dc,true)
    }
    for(let x=a+.12;x<b;x+=.52){
      const offset=.08*Math.sin(x*81),g=ground(f,x,bedFront+offset,elevation)
      f.box(x,g-.035,.40+.09*Math.sin(x*5),.17+.045*Math.cos(x*13),bedFront+offset+.13,.34,0x919187,true)
    }
  }
  return true
}}

function pavilion(f:Face,s:number,d:number,length:number,depth:number,y:number,lod:number){
  const l=s-length/2,r=s+length/2,a=d-depth/2,b=d+depth/2
  // The standard shelter supplies its steel posts and collision; fabric
  // panels over the roof express the remembered large summer tents.
  const e=y+2.55,peak:Vertex=[s,y+3.2,d],p:Vertex[]=[[l,e,b],[r,e,b],[r,e,a],[l,e,a]]
  for(let i=0;i<4;i++){
    const q=p[(i+1)%4]
    f.poly(p[i],q,peak,peak,0xddd4af,i%2?.91:1)
    f.poly(q,p[i],peak,peak,0xb7ae8f)
  }
  f.panel(s,e-.24,length,.24,b+.015,0x746e50)
  f.text('ДЕСАНТ',s,e-.21,.19,b+.025,0xf0e5c9)
  // Two simple tables and four seats per tent. Exact furniture unspecified.
  if(lod<2)for(const x of [s-1.08,s+1.08]){
    f.box(x,y+.73,.86,.07,d+.43,.86,0xd8d4c3,true)
    f.box(x,y,.075,.73,d+.05,.075,0x67675f,true)
    for(const z of [d-.75,d+.75]){
      f.box(x,y+.43,.55,.055,z+.28,.55,0xb4a989,true)
      for(const u of [-.2,.2])for(const v of [-.2,.2])f.box(x+u,y,.045,.43,z+v+.02,.045,0x666961,true)
    }
  }
}
const amber:BuildingHooks={replace(c){
  if(c.building.p.length!==4)return false
  const {y,front:f,faces}=walls(c,cafeRing,white,2.9)
  const D=faces[0].length,L=f.length
  ridgedRoof(f,y+2.9,D,y+3.52,2.4,0xbfc4c1,0x8e9997,.26)
  for(const x of [2.4,10.6])f.pane(x,y+.73,2.15,1.6,.035,4,0xb4bfc0)
  f.box(6.7,y+.02,1.25,2.15,.048,.07,0x42545b)
  f.pane(6.7,y+.49,1.08,1.6,.08,4,0x879597)
  if(c.lod===0)markDoor(f,'shop',6.7,ground(f,6.7,0,c.elevation),{name:'Янтарь'})
  f.text('ЯНТАРЬ',L/2,y+2.29,.49,.038,red)
  for(const {s,d,length,depth} of tents)pavilion(f,s,d,length,depth,ground(f,s,d,c.elevation),c.lod)
  return true
}}

function kiosk(k:typeof booths[number]):BuildingHooks{
  return {replace(c){
    if(c.building.p.length!==4)return false
    const {front:f,y,faces}=walls(c,boothRing(k),0xe8be37,2.46)
    const w=f.length,D=faces[0].length
    // A solid cap replaces the previously open roof centre. The overhanging
    // painted metal sheet has an underside as well as an opaque top.
    f.box(w/2,y+2.46,w+.17,.085,.085,D+.17,0x828580,true)
    for(const face of faces){
      face.box(face.length/2,y+2.42,face.length+.14,.12,.08,.08,0x9b8c5c,true)
      face.box(face.length/2,y+.13,face.length+.02,.13,.025,.025,0x947d37)
    }
    f.box(w/2,y+.93,w-.33,.98,.035,.035,0x474b43)
    f.panel(w/2,y+1.00,w-.46,.80,.055,0x777e70)
    for(const h of [1.01,1.39]){
      f.box(w/2,y+h,w-.48,.045,.095,.07,0x8c7657)
      for(let j=0;j<(k.bread?8:12);j++){
        const count=k.bread?8:12,x=.30+(w-.60)*(j+.5)/count
        if(k.bread){
          f.box(x,y+h+.05,.20,.14,.085,.025,j%3?0xb98442:0xc9a163)
          halfDisc(f,x,y+h+.16,.10,.087,j%3?0xc38d48:0xd9b570,8)
        }else{
          f.panel(x,y+h+.05,.095,.25,.082,[0x54823e,0x44698a,0xc6ab69,0xb36a44][j%4])
          f.panel(x,y+h+.17,.075,.045,.083,0xcac9b8)
        }
      }
    }
    for(const x of [.17,w/2,w-.17])f.box(x,y+.93,.061,.98,.106,.08,0xd7d8c6)
    f.box(w/2,y+.91,w-.28,.06,.22,.21,0x978c72)
    if(k.bread)f.text('ХЛІБ',w/2,y+2.03,.32,.025,0x744429)
    const side=faces[2]
    side.box(side.length*.5,y+.22,.78,1.93,.035,.035,0xc6a541)
    side.panel(side.length*.5+.27,y+1.1,.05,.11,.045,0x5e625a)
    return true
  }}
}
export const place:Place={name:'shirvani',buildings:[[shirvani,shop],[yantar,amber],...booths.map(k=>[k.id,kiosk(k)] as const)]}

import {sheet,sidePlane} from './cladding.ts'
import {condenser,strip} from './fittings.ts'
import {leaf} from './climbers.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import {plainCasement,slabEntries} from './slab.ts'
import type {Elevation} from './types.ts'

type Detail=0|1|2
type Finish=readonly [apron:number,frame:number,pane:number]

// The kiosk gap, July 2015, looking SW through the trees at the east corner.
// The first three enclosures are visible. The top floor and other stacks are estimates.
const sage:Finish=[0x9bab84,0xe6e7de,2]
const wine:Finish=[0x864449,0x775948,4]
const bone:Finish=[0xe4dfd3,0xe6e4d9,5]
const putty:Finish=[0xb8b2a0,0x776457,10]
const smoke:Finish=[0x9d9d99,0xd3d2c6,1]
const fluted:Finish=[0x95939a,0xe6e5dc,11]
const rose:Finish=[0xd4aa9a,0xe4e4db,5]
const ivory:Finish=[0xd5cbb8,0xd6d6cd,8]
// In the 4A listing the stack to the right has a ribbed grey face below a
// faded pink one. Which stair is shown and the remaining finishes are uncertain.
const yardStacks:readonly (readonly (Finish|null)[])[]=[
  [bone,rose,smoke,ivory],[ivory,fluted,rose,bone],
  [smoke,rose,ivory,putty],[ivory,fluted,rose,ivory],
  [bone,smoke,putty,ivory],[putty,ivory,fluted,bone],
]
const stacks=new Map<number,readonly (Finish|null)[]>([
  [0,[putty,bone,null,smoke]],
  [5,[bone,smoke,putty,bone]],
  [8,[null,bone,bone,putty]],
  [13,[sage,wine,bone,smoke]],
])

function windowBay(f:Face,x:number,y:number,w:number,h:number,key:number,lod:Detail){
  const tone=hash(key+7)
  const surround=tone<.26?0x756452:tone<.56?0xb2a69a:0xdad7cb
  f.panel(x,y-.066,w+.166,h+.168,.027,0x564d43)
  f.roomWindow(x,y,w,h,.041,key%12,tone<.26?0xdac4a3:0xf6f6ed)
  if(lod!==0)return
  // The shell remains solid. A darker inset inside each lip gives the glass
  // a shallow reveal without cutting hundreds of holes in the brickwork.
  for(const s of [-1,1])f.box(x+s*(w/2+.033),y-.015,.062,h+.03,.106,.093,surround)
  f.box(x,y+h+.012,w+.146,.078,.091,.085,0x988e7c)
  f.box(x,y-.081,w+.205,.064,.184,.184,0xc6bfb0)
  f.panel(x,y-.107,w+.205,.031,.188,0x796957)
  if(hash(key+13)<.45)f.patina(x,y-.85,w+.23,.78,.023,key%3)
}

function bars(f:Face,x:number,y:number,w:number,h:number,key:number){
  const paint=hash(key)>.52?0x53524c:0x938b7b
  const n=Math.round(w/.14)
  for(let i=0;i<=n;i++)f.panel(x+w*(i/n-.5),y,.019,h,.135,paint)
  for(const v of [.04,.43,h-.31,h-.04])f.box(x,y+v,w+.08,.022,.154,.024,paint)
}

function openRail(f:Face,x:number,y:number,w:number,key:number,lod:Detail){
  windowBay(f,x,y+.1,1.96,2.32,key,lod)
  f.box(x,y+.05,w,.68,1.072,.062,0x82786a,true)
  f.box(x,y+1.01,w+.08,.061,1.095,.088,0x45392e,true)
  if(lod!==0)return
  for(const s of [-1,1]){
    f.box(x+s*w*.5,y,.045,1.04,1.085,.067,0x534a43,true)
    f.box(x+s*w*.5,y+1.01,.054,.054,1.076,1.076,0x534a43,true)
    for(let i=1;i<7;i++)f.box(x+s*w*.5,y,.025,1,i*.15,.026,0x61564e,true)
  }
  for(let i=-9;i<=9;i++)f.panel(x+i*w/20,y+.72,.022,.31,1.04,0x534a43)
}

function enclosure(f:Face,x:number,y:number,rise:number,key:number,finish:Finish|null,lod:Detail,entranceSide=false){
  const w=2.84
  if(lod===2){
    f.panel(x,y,w,.95,.16,finish?.[0]??0x7e7164)
    f.pane(x,y+.96,w,1.48,.18,finish?.[2]??3)
    return
  }
  f.box(x,y-.113,w+.078,.159,1.104,1.11,0x887e72,true)
  if(!finish){openRail(f,x,y,w,key,lod);return}
  const [apron,frame,index]=finish
  const h=rise-.19
  const depth=finish===wine?1.151:finish===bone?1.089:1.124
  f.box(x,y+.037,w,.967,depth,depth,apron,true)
  f.box(x,y+1,w,h-1,depth-.033,depth-.033,frame,true)
  const tint=finish===wine?0xc3a798:finish===fluted?0xfff8e5:0xfcfcff
  const panes=finish===sage||finish===bone||finish===fluted||finish===rose||finish===ivory?2:1
  const span=(w-.095)/panes
  for(let i=0;i<panes;i++){
    f.pane(x+(i-(panes-1)/2)*span,y+1.038,span,h-1.083,depth-.022,index,tint)
  }
  f.box(x,y+h,w+.103,.068,depth+.084,depth+.097,0x6f665f,true)
  f.box(x,y+.967,w+.035,.058,depth+.059,depth+.06,finish===fluted?0x604742:frame,true)
  if(lod!==0)return
  for(const s of [-1,1]){
    f.box(x+s*(w/2-.025),y+1.025,.067,h-1.025,depth+.009,.08,frame,true)
    // A returning Face preserves the atlas orientation around both corners.
    const side=new Face(...sidePlane(f,x+s*w/2,depth-.033,s),f.batches)
    // In the entrance photo the upper grey bay has a honey-coloured
    // left return. Keep the other side glazed where the image is silent.
    if(entranceSide&&finish===fluted&&s<0)sheet(side,side.length/2,y+1.04,side.length-.076,h-1.08,.01,0xe4c696,.71)
    else side.pane(side.length/2,y+1.04,side.length-.076,h-1.08,.009,index,tint)
    f.box(x+s*(w/2-.03),y+.077,.072,.864,depth+.019,.054,frame,true)
  }
  f.box(x,y+.045,w+.049,.047,depth+.025,depth+.03,0x625449,true)
  if(finish===sage||finish===bone){
    sheet(f,x,y+.078,w-.08,.882,depth+.011,apron,-.125)
  }else if(finish===fluted){
    sheet(f,x,y+.082,w-.08,.876,depth+.011,apron,.083,1.06)
    f.panel(x,y+.075,w+.028,.051,depth+.037,0x543d36)
    if(entranceSide)for(let k=-1;k<=1;k++)f.panel(x+k*.682,y+1.045,.048,h-1.102,depth+.012,0xe6e4da)
  }else if(finish===rose||finish===ivory){
    for(const k of [-1,0,1])f.panel(x+k*.706,y+.081,.021,.879,depth+.009,finish===rose?0x9f776b:0x938978)
    f.patina(x,y+.071,w,.857,depth+.015,key%3)
  }else{
    for(let i=-8;i<=8;i++)f.panel(x+i*.154,y+.097,.014,.861,depth+.009,finish===wine?0x683738:0x897f73)
  }
}

function downpipe(f:Face,x:number,y:number,h:number){
  const count=10
  for(let k=0;k<count;k++){
    const a=k*2*Math.PI/count,b=(k+1)*2*Math.PI/count
    const x1=x+.068*Math.sin(a),x2=x+.068*Math.sin(b)
    const z1=.133+.068*Math.cos(a),z2=.133+.068*Math.cos(b)
    f.poly([x1,y,z1],[x2,y,z2],[x2,y+h,z2],[x1,y+h,z1],0x958b78,.91)
  }
  for(let v=1;v<h-.1;v+=2.69)f.box(x,y+v,.169,.047,.216,.215,0x655745,true)
  f.box(x,y,.149,.122,.254,.234,0x736351,true)
}

// The reference crops both shrubs below their crowns. Keep the roots outside
// the wide apron shown on the municipal plan and let only the tips overhang it.
function doorwayBushes(f:Face,door:number,height:Elevation){
  const greens=[0x91ab57,0xb1c564,0xc7d470,0xa5c568,0xbad675,0xd1e18a,0x94bd61]
  const shade=[0x6f944e,0x657f47,0x749754,0x7d9f57,0x93af69,0x91b05b,0x7a9d61]
  for(const side of [-1,1]){
    const x=door+(side<0?-3.91:4.11),d=side<0?4.09:3.46
    const base=height(f.x+f.u*x-f.v*d,f.z+f.v*x+f.u*d)
    // The left shrub fans out below the first floor. Stagger the
    // outer shoots instead of clipping them to a symmetric hedge.
    for(let shoot=0;shoot<23;shoot++){
      const key=9137+shoot*101+side*1831
      const a=shoot*2.399+side*.44,r=.364+1.31*Math.sqrt(hash(key+4))
      const dx=Math.cos(a)*r*(side<0?1.22:1.09)-side*.25,dz=Math.sin(a)*r*.69
      // Match the visible height at the left first-floor window and the
      // taller shoots across the right balcony without moving either root.
      const reachUp=side<0?(dx<.38?4.64:4.12):dx>.04?5.5:4.73
      const h=reachUp*(.64+.5*hash(key+6))-.31*r
      const stem=(t:number):Vertex=>[
        x+(.19+.81*t)*dx+.103*Math.sin(a+6*t),
        base-.088+h*t,d+(.36+.64*t)*dz+.123*Math.cos(a+.76*t)]
      for(let j=0;j<8;j++){
        const [u,y,z]=stem(j/8),[v,top]=stem((j+1)/8)
        strip(f,u,y,v,top,z,.037-.0036*j,j<4?0x695336:0x78723f)
        if(j<2)continue
        const angle=a+j*2.33
        const reach=.51+.49*hash(key+j*17)
        const tx=reach*Math.cos(angle),tz=reach*Math.sin(angle),ty=.296+.26*hash(key+j*31)
        strip(f,u,y,u+tx,y+ty,z,.013,0x6a713c)
        for(let k=0;k<17;k++){
          const id=key*113+19*j+k,t=k/17
          const phase=k*2.399+angle,bend=.196*Math.sin(phase)
          const sz=.061+.101*hash(id+34)
          const hue=j>3&&t>.19&&hash(id+12)>.17?greens:shade
          const point:Vertex=[u+t*tx+bend,y+ty*t+.224*hash(id+221),z+t*tz+.225*Math.cos(phase)]
          leaf(f,point,sz*.91,sz,1.2*Math.sin(phase)+bend,phase,hue[id%7],hash(id+54)*1.34-.46)
        }
      }
    }
  }
}

function northwest(f:Face,y:number,rise:number,lod:Detail,height:Elevation){
  const entries=slabEntries(f,y,rise,height,lod)
  if(lod===0)doorwayBushes(f,entries[1],height)
  for(const [i,center] of entries.entries())for(const side of [-1,1]){
    const column=i*2+(side>0?1:0)
    const stack=yardStacks[column]
    const bay=center+side*2.814
    const balcony=Math.max(1.957,center+side*5.793)
    for(let level=0;level<5;level++){
      const key=164372305+731*column+level*149
      const floor=y+level*rise
      plainCasement(f,bay,floor+1.165,1.865,1.498,key,lod)
      if(level===0){
        plainCasement(f,balcony,floor+1.165,1.865,1.498,key+93,lod)
        if(lod===0){
          bars(f,bay,floor+1.165,1.865,1.498,key)
          bars(f,balcony,floor+1.165,1.865,1.498,key+93)
        }
      }else enclosure(f,balcony,floor+.325,rise,key,stack[level-1],lod,column===3)
    }
  }
}

export function innerBlock(f:Face,y:number,rise:number,lod:Detail,height:Elevation){
  // Building 164372305 is a 47 m slab. The clockwise southeast wall goes
  // from p[3] toward p[2], with the observed green balcony at its right end.
  const w=f.length,top=y+5*rise+.66,long=w>30
  const garden=long&&f.u>0
  const b=f.batches
  f.panel(w/2,y+.65,w,top-y-.65,.015,0xddd6c9,b.brick,2.6,.64)
  f.panel(w/2,y-1.47,w,2.12,.026,0x9f6655,b.basement,2.7,.64)
  if(lod!==2){
    f.panel(w/2,top-.52,w,.166,.025,0xb3ac9f,b.brick,2.6)
    f.box(w/2,top-.013,w+.159,.066,.218,.265,0x655e57,true)
    if(lod===0){
      for(let i=0;i<w/5;i++){
        const x=2.24+i*5
        if(x+2.2<w)f.patina(x,top-1.17,4.32,.82,.029,i%3)
      }
      f.patina(w/2,y+.565,w,.51,.031,1)
      for(let i=0;i<w/2.95;i++){
        const x=1.4+i*2.95
        f.patina(x,y+.67,1.24+hash(i*4+108)*.9,.8+hash(i+73)*.49,.023,i%3)
      }
    }
  }
  if(!long){
    if(lod===0){
      for(const x of [2.76,w-2.7])f.panel(x,y+.36,.54,.19,.043,0x514640)
      f.box(w/2,y+.92,w+.264,.054,.123,.058,0x96835d,true)
      // Return at the corners, joining the lower exposed pipe across the
      // end wall to each long run just above the ground-floor windows.
      for(const x of [-.108,w+.108]){
        f.box(x,y+.942,.056,2.03,.122,.057,0x96835d,true)
        for(const z of [1.074,2.771])f.box(x,y+z,.085,.073,.134,.082,0x705e4f,true)
      }
      for(let i=1;i<=6;i++)f.box(w*i/7,y+.87,.044,.148,.125,.124,0x645a4d,true)
    }
    return
  }
  if(lod===0){
    for(const x of [.41,w-.41])downpipe(f,x,y+.58,top-y-.94)
    if(garden){
      f.box(w/2,y+2.94,w+.248,.057,.136,.058,0xa38b54,true)
      for(let i=0;i<14;i++)f.box((i+.948)*w/14,y+2.896,.051,.14,.164,.163,0x64594b,true)
    }else{
      f.box(5.587,y+1.671,.551,.381,.123,.127,0xeee7d8)
      f.panel(5.587,y+1.698,.506,.327,.131,0x244262)
      f.text('4А',5.587,y+1.709,.301,.14)
    }
  }
  if(!garden)return northwest(f,y,rise,lod,height)
  for(let i=0;i<14;i++){
    const x=2.01+i*(w-4.02)/13
    const seed=164372305+173*i
    const finishes=stacks.get(i)
    const width=[1,4,9,12].includes(i)?1.89:1.46
    for(let level=0;level<5;level++){
      const key=seed+level*349
      const floor=y+level*rise
      if(finishes&&level>0){
        enclosure(f,x,floor+.325,rise,key,finishes[level-1],lod)
        continue
      }
      windowBay(f,x,floor+1.129,width,1.492,key,lod)
      if(lod!==0)continue
      if(level===0&&hash(key+271)>.41)bars(f,x,floor+1.129,width,1.492,key)
      if(level>0&&!finishes&&i<13&&!stacks.has(i+1)&&hash(key+1021)>.847){
        condenser(f,x+1.31,floor+1.03)
        strip(f,x+1.018,floor+1.05,x+1.23,floor+.71,.072,.029,0xbdb6a5)
        strip(f,x+1.23,floor+.71,x+1.507,floor+.91,.072,.029,0x948e80)
      }
    }
    if(finishes&&lod<2){
      f.box(x,top+.01,1.415,.655,-3.37,.782,0xbcb5a7,true)
      f.box(x,top+.66,1.553,.091,-3.302,.887,0x625a50,true)
      if(lod===0)for(let k=-2;k<=2;k++)f.panel(x+k*.23,top+.281,.136,.276,-3.357,0x423d38)
    }
  }
}
